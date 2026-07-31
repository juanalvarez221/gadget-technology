import type { CheckoutForm } from "@/lib/checkout";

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
  mode: "wompi" | "whatsapp";
  reference: string;
  currency: string;
  subtotalCop: number;
  items: CheckoutOrderLine[];
  persisted: boolean;
  amountInCents?: number;
  checkoutUrl?: string;
  notice?: string;
}

export async function createCheckoutOrder(input: {
  items: { slug: string; quantity: number }[];
  form: CheckoutForm;
}): Promise<CheckoutOrderResponse> {
  const response = await fetch("/api/checkout/create", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      items: input.items,
      paymentMethod: input.form.payment,
      customer: {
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
    throw new Error(payload?.error || `No pudimos crear el pedido (${response.status})`);
  }
  if (!payload?.reference || !Array.isArray(payload.items)) {
    throw new Error("Respuesta de checkout inválida");
  }

  return payload as CheckoutOrderResponse;
}
