import "server-only";
import { getDb } from "@/lib/db/client.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  commitInventory,
  releaseInventory,
} from "@/modules/commerce/OrderService.server";
import type { Json } from "@/lib/db/database.types";
import type { WompiEventBody } from "@/lib/wompi";

/**
 * Payment persistence for the Wompi webhook (Phase 7).
 *
 * Idempotency comes from `payment_events.event_id` (UNIQUE): a retried event
 * hits the unique violation and returns without touching order state.
 * Status transitions go through DB RPCs that enforce the commercial FSM and
 * write status history. Approved payments commit reserved inventory.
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
  | "confirmed"
  | "preparing"
  | "shipped"
  | "delivered"
  | "cancelled"
  | "refunded"
  | "paid"
  | "fulfilled";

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
      return "confirmed";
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
  if (!hasDatabaseEnv()) return null;
  try {
    const sb = getDb();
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
  if (!hasDatabaseEnv()) return "unavailable";

  const transaction = readTransaction(event);
  if (!transaction) return "malformed";

  try {
    const sb = getDb();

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

    const { error: paymentRpcError } = await sb.rpc("transition_payment_status", {
      p_payment_id: paymentId,
      p_to: paymentStatus,
      p_reason: `wompi:${transaction.status}`,
      p_actor: "wompi_webhook",
      p_provider_transaction_id: transaction.id,
    });
    if (paymentRpcError) throw paymentRpcError;

    const { error: orderRpcError } = await sb.rpc("transition_order_status", {
      p_order_id: order.id,
      p_to: orderStatus,
      p_reason: `wompi:${transaction.status}`,
      p_actor: "wompi_webhook",
    });
    if (orderRpcError) throw orderRpcError;

    if (orderStatus === "confirmed") {
      await commitInventory(order.id);
      const { notifyOrderStatusEmail } = await import(
        "@/modules/mail/OrderMail.server"
      );
      void notifyOrderStatusEmail({ orderId: order.id, status: "confirmed" });
    } else if (orderStatus === "cancelled") {
      await releaseInventory(order.id);
      const { notifyOrderStatusEmail } = await import(
        "@/modules/mail/OrderMail.server"
      );
      void notifyOrderStatusEmail({ orderId: order.id, status: "cancelled" });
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
