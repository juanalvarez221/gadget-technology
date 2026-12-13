import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The webhook must be replay-safe: Wompi retries the same event up to three
 * times, and `payment_events.event_id` is the unique key that collapses them.
 */

const EVENTS_SECRET = "test_events_secret";
const ORDER_ID = "11111111-1111-1111-1111-111111111111";
const PAYMENT_ID = "22222222-2222-2222-2222-222222222222";
const REFERENCE = "GT-TEST-REF";

interface FakeState {
  orders: { id: string; reference: string; subtotal_cop: number; status: string }[];
  payments: { id: string; reference: string; status: string }[];
  paymentEventIds: Set<string>;
  orderUpdates: Record<string, unknown>[];
  paymentUpdates: Record<string, unknown>[];
  releasedOrders: string[];
  committedOrders: string[];
}

function createState(): FakeState {
  return {
    orders: [
      { id: ORDER_ID, reference: REFERENCE, subtotal_cop: 49_500, status: "pending_payment" },
    ],
    payments: [{ id: PAYMENT_ID, reference: REFERENCE, status: "pending" }],
    paymentEventIds: new Set<string>(),
    orderUpdates: [],
    paymentUpdates: [],
    releasedOrders: [],
    committedOrders: [],
  };
}

const state = { current: createState() };

/** Minimal stand-in for the pg-backed query builder used by PaymentService. */
function createFakeDb() {
  const db = state.current;

  function builder(table: string) {
    const filters: Record<string, unknown> = {};
    let mode: "select" | "insert" | "update" = "select";
    let payload: Record<string, unknown> = {};
    let insertError: { code?: string; message: string } | null = null;

    const result = () => {
      if (mode === "insert" && insertError) return { data: null, error: insertError };
      if (mode === "insert") {
        if (table === "payments") return { data: { id: PAYMENT_ID }, error: null };
        return { data: null, error: null };
      }
      if (mode === "update") {
        if (table === "orders") db.orderUpdates.push(payload);
        if (table === "payments") db.paymentUpdates.push(payload);
        return { data: null, error: null };
      }
      if (table === "orders") {
        const row = db.orders.find((o) => o.reference === filters.reference);
        return { data: row ?? null, error: null };
      }
      if (table === "payments") {
        const row = db.payments.find((p) => p.reference === filters.reference);
        return { data: row ? { id: row.id } : null, error: null };
      }
      return { data: null, error: null };
    };

    const api = {
      select: () => api,
      eq: (column: string, value: unknown) => {
        filters[column] = value;
        return api;
      },
      order: () => api,
      limit: () => api,
      insert: (values: Record<string, unknown>) => {
        mode = "insert";
        payload = values;
        if (table === "payment_events") {
          const eventId = String(values.event_id);
          if (db.paymentEventIds.has(eventId)) {
            insertError = { code: "23505", message: "duplicate key value" };
          } else {
            db.paymentEventIds.add(eventId);
          }
        }
        return api;
      },
      update: (values: Record<string, unknown>) => {
        mode = "update";
        payload = values;
        return api;
      },
      maybeSingle: async () => result(),
      single: async () => result(),
      then: (
        resolve: (value: { data: unknown; error: unknown }) => unknown
      ) => Promise.resolve(result()).then(resolve),
    };

    return api;
  }

  return {
    from: (table: string) => builder(table),
    rpc: async (fn: string, args: Record<string, unknown>) => {
      if (fn === "release_inventory_reservations") {
        db.releasedOrders.push(String(args.p_order_id));
        return { data: 1, error: null };
      }
      if (fn === "commit_inventory_reservations") {
        db.committedOrders.push(String(args.p_order_id));
        return { data: 1, error: null };
      }
      if (fn === "transition_order_status") {
        db.orderUpdates.push({ status: args.p_to });
        return { data: true, error: null };
      }
      if (fn === "transition_payment_status") {
        db.paymentUpdates.push({
          status: args.p_to,
          provider_transaction_id: args.p_provider_transaction_id,
        });
        return { data: true, error: null };
      }
      return { data: null, error: null };
    },
  };
}

vi.mock("@/lib/db/client.server", () => ({
  getDb: () => createFakeDb(),
}));

vi.mock("@/modules/inventory/inventoryMode.server", () => ({
  isEleventaInventoryMode: () => false,
}));

vi.mock("@/modules/inventory/SupplierNeeds.server", () => ({
  openSupplierNeedsForOrder: async () => undefined,
}));

function buildEvent(status: string, amountInCents = 4_950_000) {
  const data = {
    transaction: {
      id: "01-1532941443-49201",
      reference: REFERENCE,
      status,
      amount_in_cents: amountInCents,
      customer_email: "buyer@example.com",
    },
  };
  const properties = [
    "transaction.id",
    "transaction.status",
    "transaction.amount_in_cents",
  ];
  const timestamp = 1_730_291_411;
  const concatenated = `01-1532941443-49201${status}${amountInCents}`;
  const checksum = createHash("sha256")
    .update(`${concatenated}${timestamp}${EVENTS_SECRET}`, "utf8")
    .digest("hex");

  return {
    event: "transaction.updated",
    data,
    signature: { properties, checksum },
    timestamp,
    sent_at: "2026-07-29T16:45:05.000Z",
  };
}

async function postWebhook(body: unknown) {
  const { POST } = await import("@/app/api/payments/wompi/webhook/route");
  return POST(
    new Request("http://localhost/api/payments/wompi/webhook", {
      method: "POST",
      body: JSON.stringify(body),
      headers: { "content-type": "application/json" },
    })
  );
}

describe("POST /api/payments/wompi/webhook", () => {
  beforeEach(() => {
    state.current = createState();
    vi.stubEnv("WOMPI_EVENTS_SECRET", EVENTS_SECRET);
    vi.stubEnv(
      "DATABASE_URL",
      "postgresql://gadget:gadget@127.0.0.1:5432/gadget"
    );
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("processes an approved event once and ignores the retries", async () => {
    const event = buildEvent("APPROVED");

    const first = await postWebhook(event);
    expect(first.status).toBe(200);
    expect((await first.json()).outcome).toBe("processed");

    const retry = await postWebhook(event);
    expect(retry.status).toBe(200);
    expect((await retry.json()).outcome).toBe("duplicate");

    const retryAgain = await postWebhook(event);
    expect((await retryAgain.json()).outcome).toBe("duplicate");

    expect(state.current.orderUpdates).toEqual([{ status: "confirmed" }]);
    expect(state.current.paymentUpdates).toHaveLength(1);
    expect(state.current.paymentUpdates[0]).toMatchObject({ status: "approved" });
    expect(state.current.committedOrders).toEqual([ORDER_ID]);
  });

  it("rejects an event whose checksum does not match", async () => {
    const event = buildEvent("APPROVED");
    event.signature.checksum = "0".repeat(64);

    const res = await postWebhook(event);
    expect(res.status).toBe(401);
    expect(state.current.orderUpdates).toHaveLength(0);
  });

  it("rejects an event whose amount was altered after signing", async () => {
    const event = buildEvent("APPROVED");
    (event.data.transaction as { amount_in_cents: number }).amount_in_cents = 1;

    const res = await postWebhook(event);
    expect(res.status).toBe(401);
    expect(state.current.orderUpdates).toHaveLength(0);
  });

  it("cancels the order and releases stock on a declined transaction", async () => {
    const res = await postWebhook(buildEvent("DECLINED"));
    expect((await res.json()).outcome).toBe("processed");
    expect(state.current.orderUpdates).toEqual([{ status: "cancelled" }]);
    expect(state.current.releasedOrders).toEqual([ORDER_ID]);
  });

  it("treats a later status change as a new event", async () => {
    await postWebhook(buildEvent("PENDING"));
    const approved = await postWebhook(buildEvent("APPROVED"));
    expect((await approved.json()).outcome).toBe("processed");
    expect(state.current.orderUpdates).toEqual([
      { status: "pending_payment" },
      { status: "confirmed" },
    ]);
  });

  it("does not confirm when the paid amount does not match the order", async () => {
    const res = await postWebhook(buildEvent("APPROVED", 100));
    expect(res.status).toBe(200);
    expect((await res.json()).outcome).toBe("amount_mismatch");
    expect(state.current.orderUpdates).toHaveLength(0);
    expect(state.current.committedOrders).toHaveLength(0);
  });

  it("answers 200 for an unknown reference so Wompi stops retrying", async () => {
    const event = buildEvent("APPROVED");
    state.current.orders = [];

    const res = await postWebhook(event);
    expect(res.status).toBe(200);
    expect((await res.json()).outcome).toBe("unknown_reference");
  });

  it("refuses to run without the events secret", async () => {
    vi.stubEnv("WOMPI_EVENTS_SECRET", "");
    const res = await postWebhook(buildEvent("APPROVED"));
    expect(res.status).toBe(503);
  });

  it("rejects a structurally invalid body before touching the database", async () => {
    const res = await postWebhook({ event: "transaction.updated", data: {} });
    expect(res.status).toBe(400);
    expect(state.current.orderUpdates).toHaveLength(0);
  });
});
