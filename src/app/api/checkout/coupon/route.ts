import { NextResponse } from "next/server";
import { checkCheckoutCouponRateLimit } from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
} from "@/lib/security/requestGuard.server";
import { OrderServiceError, priceOrderLines } from "@/modules/commerce/OrderService.server";
import { quoteStoredCoupon } from "@/modules/commerce/CouponService.server";
import { parseCouponPreviewBody } from "@/modules/commerce/validation";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  const first = forwarded?.split(",")[0]?.trim();
  if (first) return first;
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

/**
 * POST /api/checkout/coupon
 * Preview. Prices come from the catalog. The coupon is re-validated on create.
 */
export async function POST(request: Request) {
  const originGuard = assertSameOriginRequest(request);
  if (!originGuard.ok) {
    return NextResponse.json(
      { error: originGuard.message },
      { status: originGuard.status }
    );
  }

  const size = assertRequestBodyWithinLimit(request, BODY_LIMITS.checkoutCoupon);
  if (!size.ok) {
    return NextResponse.json(
      { error: size.message },
      { status: size.status }
    );
  }

  const rate = await checkCheckoutCouponRateLimit({ ip: clientIp(request) });
  if (!rate.success) {
    return NextResponse.json(
      { error: "Demasiados intentos. Probá de nuevo en un momento." },
      { status: 429 }
    );
  }

  let raw: unknown;
  try {
    raw = await request.json();
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  const parsed = parseCouponPreviewBody(raw);
  if (!parsed.ok) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  let merchandiseCop: number;
  try {
    const priced = await priceOrderLines(parsed.value.items);
    merchandiseCop = priced.subtotalCop;
  } catch (error) {
    if (error instanceof OrderServiceError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "No pudimos calcular el carrito." },
      { status: 500 }
    );
  }

  const quoted = await quoteStoredCoupon(parsed.value.code, {
    merchandiseCop,
    document: parsed.value.document,
  });
  if (!quoted.ok) {
    return NextResponse.json({ error: quoted.message }, { status: 400 });
  }

  return NextResponse.json({
    code: quoted.coupon.code,
    name: quoted.coupon.name,
    kind: quoted.coupon.kind,
    merchandiseCop: quoted.quote.merchandiseCop,
    discountCop: quoted.quote.discountCop,
    payableCop: quoted.quote.payableCop,
    freeShipping: quoted.quote.freeShipping,
  });
}
