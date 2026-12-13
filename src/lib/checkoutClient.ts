import type { CheckoutForm } from "@/lib/checkout";
import type { ManualPaymentPublicConfig } from "@/lib/commerce/manualPayment";

/**
 * Browser client for `/api/checkout/create`.
 *
 * Only slugs and quantities travel to the server. Prices and totals come back
 * from the server, which is the only component allowed to compute money.
 */

export interface CheckoutOrderLine {
  slug: string;
  name: string;
  unitPriceCop: number;
  quantity: number;
  lineTotalCop: number;
}

export interface CheckoutOrderResponse {
  mode: "wompi" | "whatsapp" | "manual";
  reference: string;
  currency: string;
  /** Total a pagar (incluye envío). */
  subtotalCop: number;
  merchandiseCop?: number;
  discountCop?: number;
  shippingCop?: number;
  shippingZone?: "valle_aburra" | "national";
  freeShipping?: boolean;
  couponCode?: string | null;
  items: CheckoutOrderLine[];
  persisted: boolean;
  amountInCents?: number;
  checkoutUrl?: string;
  checkoutFields?: Record<string, string>;
  notice?: string;
  manualPayment?: Omit<ManualPaymentPublicConfig, "enabled">;
}

export interface CheckoutCouponPreview {
  code: string;
  name: string;
  kind: string;
  merchandiseCop: number;
  discountCop: number;
  payableCop: number;
  freeShipping: boolean;
}

export async function createCheckoutOrder(input: {
  items: { slug: string; quantity: number }[];
  form: CheckoutForm;
  couponCode?: string | null;
}): Promise<CheckoutOrderResponse> {
  const response = await fetch("/api/checkout/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: input.items,
      paymentMethod: input.form.payment,
      couponCode: input.couponCode || undefined,
      customer: {
        document: input.form.document.replace(/\D/g, ""),
        firstName: input.form.firstName,
        lastName: input.form.lastName,
        email: input.form.email,
        phone: input.form.phone,
        dial: input.form.dial,
      },
      shipping: {
        countryCode: input.form.countryCode,
        region: input.form.region,
        city: input.form.city,
        address: input.form.address,
        address2: input.form.address2,
        notes: input.form.notes,
      },
    }),
  });

  const payload = (await response.json().catch(() => null)) as
    | (Partial<CheckoutOrderResponse> & { error?: string })
    | null;

  if (!response.ok) {
    throw new Error(
      payload?.error || `No pudimos crear el pedido (${response.status})`
    );
  }
  if (!payload?.reference || !Array.isArray(payload.items)) {
    throw new Error("Respuesta de checkout inválida");
  }

  return payload as CheckoutOrderResponse;
}

export async function previewCheckoutCoupon(input: {
  code: string;
  items: { slug: string; quantity: number }[];
  document?: string;
}): Promise<CheckoutCouponPreview> {
  const response = await fetch("/api/checkout/coupon", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      code: input.code,
      items: input.items,
      document: input.document,
    }),
  });
  const payload = (await response.json().catch(() => null)) as
    | (Partial<CheckoutCouponPreview> & { error?: string })
    | null;
  if (!response.ok || !payload?.code) {
    throw new Error(payload?.error || "No pudimos validar el cupón");
  }
  return {
    code: payload.code,
    name: typeof payload.name === "string" ? payload.name : payload.code,
    kind: typeof payload.kind === "string" ? payload.kind : "",
    merchandiseCop: Number(payload.merchandiseCop) || 0,
    discountCop: Number(payload.discountCop) || 0,
    payableCop: Number(payload.payableCop) || 0,
    freeShipping: Boolean(payload.freeShipping),
  };
}

export async function fetchCheckoutPaymentStatus(
  reference: string,
  transactionId?: string | null
): Promise<{
  paid: boolean;
  failed: boolean;
  orderStatus: string;
  paymentStatus: string | null;
} | null> {
  const params = new URLSearchParams({ reference });
  if (transactionId) params.set("id", transactionId);
  const response = await fetch(`/api/checkout/status?${params.toString()}`, {
    cache: "no-store",
  });
  if (!response.ok) return null;
  const payload = (await response.json().catch(() => null)) as {
    paid?: boolean;
    failed?: boolean;
    orderStatus?: string;
    paymentStatus?: string | null;
  } | null;
  if (!payload || typeof payload.orderStatus !== "string") return null;
  return {
    paid: Boolean(payload.paid),
    failed: Boolean(payload.failed),
    orderStatus: payload.orderStatus,
    paymentStatus: payload.paymentStatus ?? null,
  };
}

/** Official Wompi Checkout Web: GET form to https://checkout.wompi.co/p/ */
export function submitWompiWebCheckout(fields: Record<string, string>) {
  const form = document.createElement("form");
  form.method = "GET";
  form.action = "https://checkout.wompi.co/p/";
  form.acceptCharset = "UTF-8";
  form.style.display = "none";
  form.setAttribute("aria-hidden", "true");

  for (const [name, value] of Object.entries(fields)) {
    if (!value) continue;
    const input = document.createElement("input");
    input.type = "hidden";
    input.name = name;
    input.value = value;
    form.appendChild(input);
  }

  document.body.appendChild(form);
  form.submit();
}

export async function uploadPaymentProof(input: {
  reference: string;
  document: string;
  file: File;
}): Promise<void> {
  const body = new FormData();
  body.set("reference", input.reference);
  body.set("document", input.document);
  body.set("proof", input.file);

  const response = await fetch("/api/checkout/payment-proof", {
    method: "POST",
    body,
  });
  const payload = (await response.json().catch(() => null)) as {
    ok?: boolean;
    error?: string;
  } | null;

  if (!response.ok || !payload?.ok) {
    throw new Error(payload?.error || "No pudimos subir el comprobante");
  }
}
