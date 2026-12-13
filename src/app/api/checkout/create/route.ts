import { NextResponse } from "next/server";
import { getServerEnv, isWompiCheckoutEnabled } from "@/lib/env.server";
import { getManualPaymentPublicConfig } from "@/lib/commerce/manualPayment";
import { checkCheckoutRateLimit } from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
} from "@/lib/security/requestGuard.server";
import {
  WOMPI_CURRENCY,
  buildWompiCheckoutFields,
  buildWompiCheckoutUrl,
  copToCents,
  createWompiIntegritySignature,
  wompiExpirationIso,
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
  return isWompiCheckoutEnabled();
}

const ERROR_STATUS: Record<string, number> = {
  empty_cart: 400,
  too_many_lines: 400,
  invalid_quantity: 400,
  unknown_product: 409,
  persistence_failed: 503,
  coupon_invalid: 400,
  out_of_coverage: 400,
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

  const manualConfig = getManualPaymentPublicConfig();
  if (parsed.value.paymentMethod === "manual" && !manualConfig.enabled) {
    return NextResponse.json(
      { error: "La verificación manual no está habilitada." },
      { status: 400 }
    );
  }

  if (parsed.value.paymentMethod === "wompi" && !wompiEnabled()) {
    return NextResponse.json(
      {
        error:
          "El pago con Wompi está pausado. Elegí transferencia bancaria o contraentrega (Valle de Aburrá).",
      },
      { status: 400 }
    );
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

  const base = {
    reference: order.reference,
    currency: order.currency,
    subtotalCop: order.subtotalCop,
    merchandiseCop: order.merchandiseCop,
    discountCop: order.discountCop,
    shippingCop: order.shippingCop,
    shippingZone: order.shippingZone,
    freeShipping: order.freeShipping,
    couponCode: order.couponCode,
    items: order.items,
    persisted: order.persisted,
  };

  if (parsed.value.paymentMethod === "manual") {
    // Sin pedido guardado no hay contra qué validar la transferencia.
    if (!order.persisted && process.env.NODE_ENV === "production") {
      return NextResponse.json(
        {
          error:
            "No pudimos registrar el pedido. No transfieras todavía: intentá de nuevo en un momento.",
        },
        { status: 503 }
      );
    }
    if (order.orderId) {
      await ensurePayment({
        orderId: order.orderId,
        reference: order.reference,
        amountCop: order.subtotalCop,
        provider: "manual",
      });
      const { notifyManualPaymentEmail } = await import(
        "@/modules/mail/OrderMail.server"
      );
      void notifyManualPaymentEmail({
        orderId: order.orderId,
        kind: "awaiting_proof",
      });
    }
    return NextResponse.json({
      ...base,
      mode: "manual" as const,
      manualPayment: {
        bank: manualConfig.bank,
        accountType: manualConfig.accountType,
        accountNumber: manualConfig.accountNumber,
        holder: manualConfig.holder,
        key: manualConfig.key,
        qrUrl: manualConfig.qrUrl,
      },
    });
  }

  if (parsed.value.paymentMethod !== "wompi") {
    return NextResponse.json({
      ...base,
      mode: "whatsapp" as const,
    });
  }

  if (!order.persisted && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        error:
          "No pudimos registrar el pedido. Sin eso Wompi no puede avisarnos del cobro.",
      },
      { status: 503 }
    );
  }

  const env = getServerEnv();
  const origin = siteOrigin();
  if (!origin && process.env.NODE_ENV === "production") {
    return NextResponse.json(
      {
        error:
          "Falta la URL pública del sitio para volver de Wompi después del pago.",
      },
      { status: 503 }
    );
  }

  const amountInCents = copToCents(order.subtotalCop);
  const expirationTime = wompiExpirationIso(env.inventoryReservationMinutes);
  const signature = createWompiIntegritySignature({
    reference: order.reference,
    amountInCents,
    currency: WOMPI_CURRENCY,
    integritySecret: env.wompiIntegritySecret!,
    expirationTime,
  });

  if (order.orderId) {
    await ensurePayment({
      orderId: order.orderId,
      reference: order.reference,
      amountCop: order.subtotalCop,
      provider: "wompi",
    });
  }

  const phoneDigits = parsed.value.customer.phone.replace(/\D/g, "");
  const checkoutParams = {
    publicKey: env.wompiPublicKey!,
    currency: WOMPI_CURRENCY,
    amountInCents,
    reference: order.reference,
    signature,
    expirationTime,
    redirectUrl: origin
      ? `${origin}/checkout?order=${encodeURIComponent(order.reference)}`
      : undefined,
    customerEmail: parsed.value.customer.email,
    customerFullName:
      `${parsed.value.customer.firstName} ${parsed.value.customer.lastName}`.trim(),
    customerPhone: phoneDigits || undefined,
    customerPhonePrefix: parsed.value.customer.dial || undefined,
    customerLegalId: parsed.value.customer.document || undefined,
    shippingAddress: parsed.value.shipping.address,
    shippingAddress2: parsed.value.shipping.address2,
    shippingCountry: parsed.value.shipping.countryCode,
    shippingCity: parsed.value.shipping.city,
    shippingRegion: parsed.value.shipping.region,
    shippingPhone: phoneDigits || undefined,
  };
  const checkoutFields = buildWompiCheckoutFields(checkoutParams);
  const checkoutUrl = buildWompiCheckoutUrl(checkoutParams);

  if (!checkoutUrl || !checkoutFields) {
    return NextResponse.json(
      { error: "No pudimos abrir la pasarela de Wompi." },
      { status: 503 }
    );
  }

  return NextResponse.json({
    ...base,
    mode: "wompi" as const,
    amountInCents,
    checkoutUrl,
    checkoutFields,
  });
}
