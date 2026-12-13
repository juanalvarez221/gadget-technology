import { NextResponse } from "next/server";
import { checkCheckoutIdentityRateLimit } from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
} from "@/lib/security/requestGuard.server";
import { lookupCustomerOrder } from "@/modules/commerce/CustomerOrderLookup.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const REFERENCE_PATTERN = /^GT-[A-Z0-9]+-[A-F0-9]{8}$/;

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Seguimiento de pedido: referencia + cédula. Rate limit por IP y por referencia. */
export async function POST(request: Request) {
  const originGuard = assertSameOriginRequest(request);
  if (!originGuard.ok) {
    return NextResponse.json(
      { error: originGuard.message },
      { status: originGuard.status }
    );
  }
  const size = assertRequestBodyWithinLimit(request, BODY_LIMITS.checkout);
  if (!size.ok) {
    return NextResponse.json({ error: size.message }, { status: size.status });
  }

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const reference = String(body.reference ?? "").trim().toUpperCase();
  const document = String(body.document ?? "").replace(/\D/g, "");
  if (!REFERENCE_PATTERN.test(reference) || document.length < 6 || document.length > 12) {
    return NextResponse.json(
      { error: "Revisá la referencia (GT-…) y la cédula." },
      { status: 400 }
    );
  }

  const rate = await checkCheckoutIdentityRateLimit({
    ip: clientIp(request),
    documentKey: `order:${reference}`,
  });
  if (!rate.success) {
    return NextResponse.json(
      { error: "Demasiados intentos. Esperá un momento y probá de nuevo." },
      { status: 429, headers: { "Retry-After": String(rate.retryAfterSec) } }
    );
  }

  try {
    const order = await lookupCustomerOrder({ reference, document });
    if (!order) {
      return NextResponse.json(
        { error: "No encontramos un pedido con esa referencia y esa cédula." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { order },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "customer_order_lookup_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return NextResponse.json(
      { error: "No pudimos consultar el pedido ahora. Probá en un momento." },
      { status: 503 }
    );
  }
}
