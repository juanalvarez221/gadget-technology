import { NextResponse } from "next/server";
import { z } from "zod";
import {
  ORDER_REFERENCE_PATTERN,
  WOMPI_TRANSACTION_ID_PATTERN,
} from "@/lib/wompi";
import {
  checkCheckoutStatusRateLimit,
} from "@/lib/security/rateLimit.server";
import { assertSameOriginOrSameSiteBeacon } from "@/lib/security/requestGuard.server";
import {
  confirmWompiFromProvider,
  getPublicCheckoutPaymentStatus,
} from "@/modules/commerce/PaymentService.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const QuerySchema = z.object({
  reference: z
    .string()
    .trim()
    .regex(ORDER_REFERENCE_PATTERN, "Referencia inválida"),
  id: z
    .string()
    .trim()
    .regex(WOMPI_TRANSACTION_ID_PATTERN, "Transacción inválida")
    .optional(),
});

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * GET /api/checkout/status?reference=GT-…&id=…
 * Non-PII snapshot. If Wompi appended a transaction id, we also ask Wompi
 * directly so the UI does not wait only on the webhook.
 */
export async function GET(request: Request) {
  const originGuard = assertSameOriginOrSameSiteBeacon(request);
  if (!originGuard.ok) {
    return NextResponse.json(
      { error: originGuard.message },
      { status: originGuard.status }
    );
  }

  const rate = await checkCheckoutStatusRateLimit({ ip: clientIp(request) });
  if (!rate.success) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo en un momento." },
      { status: 429 }
    );
  }

  const params = new URL(request.url).searchParams;
  const idRaw = params.get("id")?.trim() || undefined;
  const parsed = QuerySchema.safeParse({
    reference: params.get("reference") ?? "",
    ...(idRaw ? { id: idRaw } : {}),
  });
  if (!parsed.success) {
    return NextResponse.json({ error: "Referencia inválida" }, { status: 400 });
  }

  let snapshot = await getPublicCheckoutPaymentStatus(parsed.data.reference);
  if (
    snapshot &&
    !snapshot.paid &&
    !snapshot.failed &&
    parsed.data.id
  ) {
    try {
      await confirmWompiFromProvider({
        reference: parsed.data.reference,
        transactionId: parsed.data.id,
      });
    } catch {
      /* webhook may still land; keep polling */
    }
    snapshot = await getPublicCheckoutPaymentStatus(parsed.data.reference);
  }

  if (!snapshot) {
    return NextResponse.json({ error: "Pedido no encontrado" }, { status: 404 });
  }

  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}
