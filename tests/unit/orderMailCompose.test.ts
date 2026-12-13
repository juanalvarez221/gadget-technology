import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  composeOrderMail,
  type OrderMailItem,
  type OrderMailOrder,
} from "@/modules/mail/OrderMail.server";
import { isTransientSmtpError } from "@/modules/mail/MailTransport.server";
import { renderOrderStatusEmail } from "@/modules/mail/templates/orderEmail";

const items: OrderMailItem[] = [
  { product_name: "Portátil Lenovo IdeaPad", quantity: 1, unit_price_cop: 2_800_000 },
];

function order(overrides: Partial<OrderMailOrder> = {}): OrderMailOrder {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    reference: "GT-TEST-ABCDEF12",
    status: "confirmed",
    subtotal_cop: 2_815_000,
    shipping_cop: 15_000,
    shipping_zone: "valle_aburra",
    discount_cop: 0,
    coupon_code: null,
    customer_email: "ana@example.com",
    customer_phone: "+573001234567",
    customer_document: "1036123456",
    survey_sent_at: null,
    shipping_snapshot: {
      firstName: "Ana",
      lastName: "Pérez",
      city: "Envigado",
      region: "Antioquia",
      address: "Calle 1",
      paymentMethod: "cod",
    },
    ...overrides,
  };
}

const manual = (overrides: Partial<OrderMailOrder> = {}) =>
  order({
    status: "pending_payment",
    shipping_cop: 20_000,
    shipping_zone: "national",
    subtotal_cop: 2_820_000,
    shipping_snapshot: { firstName: "Ana", city: "Cali", paymentMethod: "manual" },
    ...overrides,
  });

describe("composeOrderMail", () => {
  beforeEach(() => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://tienda.example");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("tells the store about a new COD order with a panel link and the customer's contact", () => {
    const mail = composeOrderMail(order(), items, { kind: "ops_new_order" });
    expect(mail.audience).toBe("ops");
    expect(mail.subject).toMatch(/^Nuevo pedido contraentrega · .*2\.815\.000 · GT-TEST-ABCDEF12$/);
    expect(mail.dedupeKey).toBe("order:00000000-0000-4000-8000-000000000001:new_order:ops");
    expect(mail.model.action?.url).toBe(
      "https://tienda.example/dashboard/orders?q=GT-TEST-ABCDEF12"
    );
    expect(mail.model.metaLines).toEqual(
      expect.arrayContaining(["Tel/WhatsApp: +573001234567", "Cédula: 1036123456"])
    );
  });

  it("does not call a verified transfer a new order", () => {
    const mail = composeOrderMail(manual({ status: "confirmed" }), items, { kind: "ops_new_order" });
    expect(mail.subject).toMatch(/^Pago verificado · listo para despachar/);
  });

  it("warns the store when a transfer order is created, before any payment", () => {
    const mail = composeOrderMail(manual(), items, { kind: "ops_order_created" });
    expect(mail.subject).toMatch(/^Nuevo pedido · esperando transferencia/);
    expect(mail.dedupeKey).toMatch(/:created:ops$/);
    expect(mail.model.intro).toContain("No despaches antes de ver el dinero en el banco");
  });

  it("breaks the total into products, discount and shipping", () => {
    const mail = composeOrderMail(
      order({ discount_cop: 100_000, coupon_code: "HOLA", subtotal_cop: 2_715_000 }),
      items,
      { kind: "status", status: "confirmed" }
    );
    const labels = mail.model.totalLines?.map((l) => l.label);
    expect(labels).toEqual(["Productos", "Descuento (HOLA)", "Envío · Valle de Aburrá"]);
    const { text } = renderOrderStatusEmail(mail.model);
    expect(text).toContain("Envío · Valle de Aburrá:");
    expect(text).toContain("Ver mi pedido: https://tienda.example/pedido?ref=GT-TEST-ABCDEF12");
  });

  it("keeps a separate dedupe key per rejected attempt", () => {
    const first = composeOrderMail(manual(), items, { kind: "proof_rejected", attempt: 1, reason: "Ilegible." });
    const second = composeOrderMail(manual(), items, { kind: "proof_rejected", attempt: 2 });
    expect(first.dedupeKey).not.toBe(second.dedupeKey);
    expect(first.model.intro).toContain("no pudimos confirmar el pago: Ilegible.");
  });

  it("flags a reused proof in the subject", () => {
    const mail = composeOrderMail(manual(), items, {
      kind: "proof_received",
      attempt: 1,
      duplicateOf: ["GT-OTRO-11111111"],
    });
    expect(mail.subject).toMatch(/^ALERTA duplicado/);
  });

  it("greets without a name instead of 'Hola hola'", () => {
    const mail = composeOrderMail(
      order({ shipping_snapshot: { paymentMethod: "cod" } }),
      items,
      { kind: "status", status: "confirmed" }
    );
    const { html, text } = renderOrderStatusEmail(mail.model);
    expect(html).not.toMatch(/Hola hola/i);
    expect(text).toContain("Hola,");
  });
});

describe("isTransientSmtpError", () => {
  it("retries network and 4xx failures but not 5xx rejections", () => {
    expect(isTransientSmtpError({ code: "ETIMEDOUT" })).toBe(true);
    expect(isTransientSmtpError({ responseCode: 421 })).toBe(true);
    expect(isTransientSmtpError({ responseCode: 535 })).toBe(false);
    expect(isTransientSmtpError({ code: "EAUTH" })).toBe(false);
  });
});
