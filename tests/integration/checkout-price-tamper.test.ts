import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SHIPPING_FEES_COP } from "@/lib/commerce/shipping";
import { products } from "@/data/products";

/**
 * The browser may only send slugs and quantities. Anything money-shaped in the
 * payload must be ignored and recomputed from the catalog. The amount to
 * collect is merchandise + the server-side shipping fee for the zone.
 */

const sample = products[0];
const second = products[1];
/** Medellín → Valle de Aburrá. */
const SHIPPING = SHIPPING_FEES_COP.valle_aburra;

const VALID_CUSTOMER = {
  firstName: "Juan",
  lastName: "Pérez",
  document: "1234567890",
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
      headers: {
        "content-type": "application/json",
        origin: "http://localhost:3000",
      },
    })
  );
}

describe("POST /api/checkout/create — price tampering", () => {
  beforeEach(async () => {
    vi.stubEnv("CATALOG_PROVIDER", "seed");
    vi.stubEnv("DATABASE_URL", "");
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
    expect(body.merchandiseCop).toBe(sample.price);
    expect(body.shippingCop).toBe(SHIPPING);
    expect(body.subtotalCop).toBe(sample.price + SHIPPING);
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
    expect(body.subtotalCop).toBe(sample.price * 2 + second.price + SHIPPING);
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

  it("rejects Wompi checkout while card payments are paused", async () => {
    const res = await postCheckout({
      items: [{ slug: sample.slug, quantity: 1 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "wompi",
    });

    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.checkoutUrl).toBeUndefined();
    expect(String(body.error).toLowerCase()).toContain("wompi");
  });

  it("keeps Wompi closed when it is switched on without credentials", async () => {
    vi.stubEnv("WOMPI_CHECKOUT_ENABLED", "1");
    vi.stubEnv("NEXT_PUBLIC_WOMPI_PUBLIC_KEY", "");
    vi.stubEnv("WOMPI_INTEGRITY_SECRET", "");
    vi.resetModules();

    const res = await postCheckout({
      items: [{ slug: sample.slug, quantity: 1 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "wompi",
    });

    expect(res.status).toBe(400);
    expect((await res.json()).checkoutUrl).toBeUndefined();
  });

  it("opens Wompi even when PAYMENTS_PROVIDER is still whatsapp", async () => {
    vi.stubEnv("WOMPI_CHECKOUT_ENABLED", "1");
    vi.stubEnv("PAYMENTS_PROVIDER", "whatsapp");
    vi.stubEnv("NEXT_PUBLIC_WOMPI_PUBLIC_KEY", "pub_test_123");
    vi.stubEnv("WOMPI_INTEGRITY_SECRET", "test_integrity_secret");
    vi.resetModules();

    const res = await postCheckout({
      items: [{ slug: sample.slug, quantity: 1 }],
      customer: VALID_CUSTOMER,
      shipping: VALID_SHIPPING,
      paymentMethod: "wompi",
    });

    const body = await res.json();
    expect(res.status).toBe(200);
    expect(body.mode).toBe("wompi");
    expect(body.checkoutUrl).toContain("https://checkout.wompi.co/p/");
    expect(body.checkoutFields["public-key"]).toBe("pub_test_123");
    expect(body.checkoutFields["signature:integrity"]).toBeTruthy();
  });

  it("signs the server total (with shipping) when Wompi is enabled", async () => {
    vi.stubEnv("WOMPI_CHECKOUT_ENABLED", "1");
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
    expect(body.amountInCents).toBe((sample.price + SHIPPING) * 100);

    const url = new URL(body.checkoutUrl);
    const expirationTime = url.searchParams.get("expiration-time");
    expect(expirationTime).toBeTruthy();
    const { createWompiIntegritySignature } = await import("@/lib/wompi");
    const expected = createWompiIntegritySignature({
      reference: body.reference,
      amountInCents: (sample.price + SHIPPING) * 100,
      currency: "COP",
      integritySecret: "test_integrity_secret",
      expirationTime: expirationTime!,
    });

    expect(url.searchParams.get("signature:integrity")).toBe(expected);
    expect(url.searchParams.get("amount-in-cents")).toBe(
      String((sample.price + SHIPPING) * 100)
    );
    expect(body.checkoutFields["customer-data:email"]).toBe(VALID_CUSTOMER.email);
    expect(body.checkoutFields["shipping-address:city"]).toBe(VALID_SHIPPING.city);
  });

  it("rejects a malformed checkout status reference", async () => {
    vi.resetModules();
    const { GET } = await import("@/app/api/checkout/status/route");
    const res = await GET(
      new Request("http://localhost/api/checkout/status?reference=nope", {
        headers: { origin: "http://localhost:3000" },
      })
    );
    expect(res.status).toBe(400);
  });

  it("rejects a malformed Wompi transaction id on checkout status", async () => {
    vi.resetModules();
    const { GET } = await import("@/app/api/checkout/status/route");
    const res = await GET(
      new Request(
        "http://localhost/api/checkout/status?reference=GT-ABC123-DEADBEEF&id=bad%20id",
        {
          headers: { origin: "http://localhost:3000" },
        }
      )
    );
    expect(res.status).toBe(400);
  });

  it("rejects a coupon preview without a valid code", async () => {
    vi.resetModules();
    const { POST } = await import("@/app/api/checkout/coupon/route");
    const res = await POST(
      new Request("http://localhost/api/checkout/coupon", {
        method: "POST",
        body: JSON.stringify({
          code: "no",
          items: [{ slug: sample.slug, quantity: 1 }],
        }),
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
      })
    );
    expect(res.status).toBe(400);
  });
});
