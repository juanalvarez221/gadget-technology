import "server-only";
import { getSupabaseAdmin } from "@/lib/db/client.server";
import { hasSupabaseAdminEnv } from "@/lib/env.server";
import { releaseInventory } from "@/modules/commerce/OrderService.server";
import type { Json } from "@/lib/db/database.types";
import type { WompiEventBody } from "@/lib/wompi";

/**
 * Payment persistence for the Wompi webhook (Phase 7).
 *
 * Idempotency comes from `payment_events.event_id` (UNIQUE): a retried event
 * hits the unique violation and returns without touching order state.
 */

export type PaymentDbStatus =
  | "pending"
  | "approved"
  | "declined"
  | "voided"
  | "error";

export type OrderDbStatus =
  | "draft"
  | "pending_payment"
  | "paid"
  | "fulfilled"
  | "cancelled"
  | "refunded";

export type WebhookOutcome =
  | "processed"
  | "duplicate"
  | "unknown_reference"
  | "malformed"
  | "unavailable";

export interface WompiTransactionView {
  id: string;
  reference: string;
  status: string;
  amountInCents: number;
}

const POSTGRES_UNIQUE_VIOLATION = "23505";

/** Fields that must never be persisted from a provider payload. */
const REDACTED_KEYS = new Set([
  "customer_email",
  "customer_data",
  "billing_data",
  "shipping_address",
  "payment_method",
  "payment_source_id",
]);

export function redactPaymentPayload(value: unknown): Json {
  if (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  ) {
    return value;
  }
  if (Array.isArray(value)) return value.map(redactPaymentPayload);
  if (typeof value === "object") {
    const output: { [key: string]: Json } = {};
    for (const [key, entry] of Object.entries(value)) {
      output[key] = REDACTED_KEYS.has(key)
        ? "[redacted]"
        : redactPaymentPayload(entry);
    }
    return output;
  }
  return null;
}

export function readTransaction(
  event: Pick<WompiEventBody, "data">
): WompiTransactionView | null {
  const transaction = (event.data as { transaction?: unknown }).transaction;
  if (!transaction || typeof transaction !== "object") return null;
  const t = transaction as Record<string, unknown>;
  if (typeof t.id !== "string" || !t.id) return null;
  if (typeof t.reference !== "string" || !t.reference) return null;
  if (typeof t.status !== "string" || !t.status) return null;
  const amount = Number(t.amount_in_cents);
  if (!Number.isFinite(amount)) return null;
  return {
    id: t.id,
    reference: t.reference,
    status: t.status,
    amountInCents: Math.trunc(amount),
  };
}

/** Stable per state transition: retries of the same event collapse into one. */
export function buildEventId(transaction: WompiTransactionView): string {
  return `wompi:${transaction.id}:${transaction.status.toUpperCase()}`;
}

export function mapPaymentStatus(providerStatus: string): PaymentDbStatus {
  switch (providerStatus.toUpperCase()) {
    case "APPROVED":
      return "approved";
    case "DECLINED":
      return "declined";
    case "VOIDED":
      return "voided";
    case "ERROR":
      return "error";
    default:
      return "pending";
  }
}

export function mapOrderStatus(providerStatus: string): OrderDbStatus {
  switch (providerStatus.toUpperCase()) {
    case "APPROVED":
      return "paid";
    case "DECLINED":
    case "VOIDED":
    case "ERROR":
      return "cancelled";
    default:
      return "pending_payment";
  }
}

/** Creates the pending payment row for an order, or returns the existing one. */
export async function ensurePayment(options: {
  orderId: string;
  reference: string;
  amountCop: number;
}): Promise<string | null> {
  if (!hasSupabaseAdminEnv()) return null;
  try {
    const sb = getSupabaseAdmin();
    const { data: existing, error: selectError } = await sb
      .from("payments")
      .select("id")
      .eq("reference", options.reference)
      .maybeSingle();
    if (selectError) throw selectError;
    if (existing) return existing.id;

    const { data, error } = await sb
      .from("payments")
      .insert({
        order_id: options.orderId,
        provider: "wompi",
        reference: options.reference,
        status: "pending",
        amount_cop: options.amountCop,
      })
      .select("id")
      .single();
    if (error) throw error;
    return data.id;
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "payment_row_failed",
        reference: options.reference,
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return null;
  }
}

/**
 * Applies a verified Wompi event. The caller must have validated the checksum
 * before calling: this function assumes authenticity and only enforces
 * idempotency plus state transitions.
 */
export async function applyWompiTransactionEvent(
  event: WompiEventBody
): Promise<WebhookOutcome> {
  if (!hasSupabaseAdminEnv()) return "unavailable";

  const transaction = readTransaction(event);
  if (!transaction) return "malformed";

  try {
    const sb = getSupabaseAdmin();

    const { data: order, error: orderError } = await sb
      .from("orders")
      .select("id, subtotal_cop")
      .eq("reference", transaction.reference)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return "unknown_reference";

    const paymentId = await ensurePayment({
      orderId: order.id,
      reference: transaction.reference,
      amountCop: order.subtotal_cop,
    });
    if (!paymentId) return "unavailable";

    const { error: eventError } = await sb.from("payment_events").insert({
      payment_id: paymentId,
      event_id: buildEventId(transaction),
      event_type: event.event,
      payload: redactPaymentPayload(event.data),
    });
    if (eventError) {
      if (eventError.code === POSTGRES_UNIQUE_VIOLATION) return "duplicate";
      throw eventError;
    }

    const paymentStatus = mapPaymentStatus(transaction.status);
    const orderStatus = mapOrderStatus(transaction.status);

    const { error: paymentUpdateError } = await sb
      .from("payments")
      .update({
        status: paymentStatus,
        provider_transaction_id: transaction.id,
      })
      .eq("id", paymentId);
    if (paymentUpdateError) throw paymentUpdateError;

    const { error: orderUpdateError } = await sb
      .from("orders")
      .update({ status: orderStatus })
      .eq("id", order.id);
    if (orderUpdateError) throw orderUpdateError;

    if (orderStatus === "cancelled") {
      await releaseInventory(order.id);
    }

    return "processed";
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "wompi_webhook_failed",
        transactionId: transaction.id,
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    throw error;
  }
}
