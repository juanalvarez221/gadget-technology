import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { products } from "@/data/products";

/**
 * The browser may only send slugs and quantities. Anything money-shaped in the
 * payload must be ignored and recomputed from the catalog.
 */

const sample = products[0];
const second = products[1];

const VALID_CUSTOMER = {
  firstName: "Juan",
  lastName: "Pérez",
  email: "juan@example.com",
  phone: "3001234567",
  dial: "+57",
};

const VALID_SHIPPING = {
  countryCode: "CO",
  region: "Antioquia",
  city: "Medellín",
  address: "Calle 10 # 5-20",
};

async function postCheckout(body: unknown) {
  const { POST } = await import("@/app/api/checkout/create/route");
  return POST(
    new Request("http://localhost/api/checkout/create", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    })
  );
}

describe("POST /api/checkout/create — price tampering", () => {
  beforeEach(async () => {
    vi.stubEnv("CATALOG_PROVIDER", "seed");
    vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "");
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("PAYMENTS_PROVIDER", "whatsapp");
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    resetMemoryRateLimitForTests();
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("ignores client-supplied prices and totals", async () => {
    const res = await postCheckout({
      items: [
        { slug: sample.slug, quantity: 1, price: 1, unitPriceCop: 1 },
      ],
      subtotal: 1,
      subtotalCop: 1,
      amountInCents: 100,
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "cod",
    });

    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.subtotalCop).toBe(sample.price);
    expect(body.items[0].unitPriceCop).toBe(sample.price);
    expect(body.amountInCents).toBeUndefined();
  });

  it("recomputes the subtotal across several lines", async () => {
    const res = await postCheckout({
      items: [
        { slug: sample.slug, quantity: 2 },
        { slug: second.slug, quantity: 1 },
      ],
      subtotalCop: 0,
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "cod",
    });

    const body = await res.json();
    expect(body.subtotalCop).toBe(sample.price * 2 + second.price);
  });

  it("issues a fresh unique reference per order", async () => {
    const payload = {
      items: [{ slug: sample.slug, quantity: 1 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "cod",
    };
    const first = await (await postCheckout(payload)).json();
    const again = await (await postCheckout(payload)).json();

    expect(first.reference).toMatch(/^GT-[0-9A-Z]+-[0-9A-F]{8}$/);
    expect(again.reference).not.toBe(first.reference);
  });

  it("rejects unknown products instead of trusting the payload", async () => {
    const res = await postCheckout({
      items: [{ slug: "producto-inexistente", quantity: 1, price: 10 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "cod",
    });
    expect(res.status).toBe(409);
  });

  it("rejects invalid quantities", async () => {
    const negative = await postCheckout({
      items: [{ slug: sample.slug, quantity: -3 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "cod",
    });
    expect(negative.status).toBe(400);

    const fractional = await postCheckout({
      items: [{ slug: sample.slug, quantity: 1.5 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "cod",
    });
    expect(fractional.status).toBe(400);
  });

  it("rejects malformed contact data", async () => {
    const res = await postCheckout({
      items: [{ slug: sample.slug, quantity: 1 }],
      customer: { ...VALID_CUSTOMER, email: "not-an-email" },
      shipping: VALID_SHIPPING,
      paymentMethod: "cod",
    });
    expect(res.status).toBe(400);
  });

  it("falls back to the WhatsApp mode when Wompi is not enabled", async () => {
    const res = await postCheckout({
      items: [{ slug: sample.slug, quantity: 1 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "wompi",
    });

    const body = await res.json();
    expect(body.mode).toBe("whatsapp");
    expect(body.checkoutUrl).toBeUndefined();
  });

  it("signs the server subtotal when Wompi is enabled", async () => {
    vi.stubEnv("PAYMENTS_PROVIDER", "wompi");
    vi.stubEnv("NEXT_PUBLIC_WOMPI_PUBLIC_KEY", "pub_test_123");
    vi.stubEnv("WOMPI_INTEGRITY_SECRET", "test_integrity_secret");
    vi.resetModules();

    const res = await postCheckout({
      items: [{ slug: sample.slug, quantity: 1 }],
      subtotalCop: 1,
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "wompi",
    });

    const body = await res.json();
    expect(body.mode).toBe("wompi");
    expect(body.amountInCents).toBe(sample.price * 100);

    const { createWompiIntegritySignature } = await import("@/lib/wompi");
    const expected = createWompiIntegritySignature({
      reference: body.reference,
      amountInCents: sample.price * 100,
      currency: "COP",
      integritySecret: "test_integrity_secret",
    });

    const url = new URL(body.checkoutUrl);
    expect(url.searchParams.get("signature:integrity")).toBe(expected);
    expect(url.searchParams.get("amount-in-cents")).toBe(
      String(sample.price * 100)
    );
  });
});
