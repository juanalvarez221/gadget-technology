import { NextResponse } from "next/server";
import { getServerEnv } from "@/lib/env.server";
import { checkCheckoutRateLimit } from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
} from "@/lib/security/requestGuard.server";
import {
  WOMPI_CURRENCY,
  buildWompiCheckoutUrl,
  copToCents,
  createWompiIntegritySignature,
} from "@/lib/wompi";
import {
  OrderServiceError,
  createOrder,
} from "@/modules/commerce/OrderService.server";
import { ensurePayment } from "@/modules/commerce/PaymentService.server";
import { parseCreateOrderBody } from "@/modules/commerce/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/** Never derived from the Host header: prevents redirect-host injection. */
function siteOrigin(): string | null {
  const configured = getServerEnv().publicSiteUrl;
  if (!configured) return null;
  try {
    return new URL(configured).origin;
  } catch {
    return null;
  }
}

function wompiEnabled(): boolean {
  const env = getServerEnv();
  if (env.paymentsProvider === "whatsapp") return false;
  return Boolean(env.wompiPublicKey && env.wompiIntegritySecret);
}

const ERROR_STATUS: Record<string, number> = {
  empty_cart: 400,
  too_many_lines: 400,
  invalid_quantity: 400,
  unknown_product: 409,
  insufficient_stock: 409,
  persistence_failed: 503,
};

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
    return NextResponse.json(
      { error: size.message },
      { status: size.status }
    );
  }

  const rate = await checkCheckoutRateLimit({ ip: clientIp(request) });
  if (!rate.success) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo en un momento." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": String(rate.remaining),
        },
      }
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = parseCreateOrderBody(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  let order;
  try {
    order = await createOrder(parsed.value);
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: ERROR_STATUS[error.code] ?? 400 }
      );
    }
    console.error(
      JSON.stringify({
        event: "checkout_create_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return NextResponse.json(
      { error: "No pudimos crear el pedido." },
      { status: 500 }
    );
  }

  // The subtotal echoed here is the server's, so the UI cannot disagree.
  const base = {
    reference: order.reference,
    currency: order.currency,
    subtotalCop: order.subtotalCop,
    items: order.items,
    persisted: order.persisted,
  };

  const wantsWompi = parsed.value.paymentMethod === "wompi";
  if (!wantsWompi || !wompiEnabled()) {
    return NextResponse.json({
      ...base,
      mode: "whatsapp" as const,
      ...(wantsWompi ? { notice: "Wompi no está habilitado; cerramos por WhatsApp." } : {}),
    });
  }

  const env = getServerEnv();
  const amountInCents = copToCents(order.subtotalCop);
  const signature = createWompiIntegritySignature({
    reference: order.reference,
    amountInCents,
    currency: WOMPI_CURRENCY,
    integritySecret: env.wompiIntegritySecret!,
  });

  if (order.orderId) {
    await ensurePayment({
      orderId: order.orderId,
      reference: order.reference,
      amountCop: order.subtotalCop,
    });
  }

  const origin = siteOrigin();
  const checkoutUrl = buildWompiCheckoutUrl({
    publicKey: env.wompiPublicKey!,
    currency: WOMPI_CURRENCY,
    amountInCents,
    reference: order.reference,
    signature,
    redirectUrl: origin ? `${origin}/checkout?order=${order.reference}` : undefined,
    customerEmail: parsed.value.customer.email,
  });

  if (!checkoutUrl) {
    return NextResponse.json({ ...base, mode: "whatsapp" as const });
  }

  return NextResponse.json({
    ...base,
    mode: "wompi" as const,
    amountInCents,
    checkoutUrl,
  });
}
