import "server-only";
import { getDb } from "@/lib/db/client.server";
import { dbQuery } from "@/lib/db/pool.server";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";
import {
  commitInventory,
  releaseInventory,
  reserveInventory,
} from "@/modules/commerce/OrderService.server";
import type { Json } from "@/lib/db/database.types";
import {
  copToCents,
  fetchWompiTransaction,
  type WompiEventBody,
} from "@/lib/wompi";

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
  | "amount_mismatch"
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
  provider?: "wompi" | "manual";
}): Promise<string | null> {
  if (!hasDatabaseEnv()) return null;
  const provider = options.provider ?? "wompi";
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
        provider,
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

export const MAX_PROOF_ATTEMPTS = 5;

export type AttachProofResult =
  | { ok: true; proofUrl: string; duplicateOf: string[]; attempt: number }
  | {
      ok: false;
      error:
        | "unavailable"
        | "not_found"
        | "invalid_state"
        | "already_approved"
        | "too_many_attempts";
      message: string;
    };

/** Mismo mensaje para "no existe" y "cédula no coincide": no revela pedidos ajenos. */
const ORDER_NOT_FOUND_MESSAGE =
  "No encontramos un pedido con esa referencia y esa cédula.";

function digitsOnly(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

/**
 * Adjunta el comprobante a un pago manual pendiente.
 * Exige referencia + cédula del comprador y guarda la huella SHA-256 para
 * detectar el mismo archivo reutilizado en otro pedido.
 */
export async function attachPaymentProof(options: {
  reference: string;
  document: string;
  proofUrl: string;
  sha256: string;
}): Promise<AttachProofResult> {
  if (!hasDatabaseEnv()) {
    return {
      ok: false,
      error: "unavailable",
      message: "Base de datos no disponible",
    };
  }

  try {
    const sb = getDb();
    const { data: order, error: orderError } = await sb
      .from("orders")
      .select("id, status, reference, customer_document")
      .eq("reference", options.reference)
      .maybeSingle();
    if (orderError) throw orderError;
    const document = digitsOnly(options.document);
    if (
      !order ||
      !document ||
      digitsOnly(order.customer_document) !== document
    ) {
      return { ok: false, error: "not_found", message: ORDER_NOT_FOUND_MESSAGE };
    }
    if (order.status !== "pending_payment") {
      return {
        ok: false,
        error: "invalid_state",
        message: "Este pedido ya no acepta comprobantes",
      };
    }

    const { data: payment, error: payError } = await sb
      .from("payments")
      .select("id, provider, status, proof_attempts")
      .eq("order_id", order.id)
      .eq("provider", "manual")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (payError) throw payError;
    if (!payment) {
      return {
        ok: false,
        error: "not_found",
        message: "Este pedido no es por transferencia",
      };
    }
    if (payment.status === "approved") {
      return {
        ok: false,
        error: "already_approved",
        message: "Este pago ya fue verificado",
      };
    }
    const attempts = Number(payment.proof_attempts ?? 0);
    if (attempts >= MAX_PROOF_ATTEMPTS) {
      return {
        ok: false,
        error: "too_many_attempts",
        message:
          "Llegaste al máximo de comprobantes para este pedido. Escribinos por WhatsApp y lo revisamos.",
      };
    }

    const dupes = await dbQuery<{ reference: string }>(
      `SELECT reference FROM public.payments
        WHERE proof_sha256 = $1 AND order_id <> $2
        LIMIT 5`,
      [options.sha256, order.id]
    );
    const duplicateOf = [...new Set(dupes.map((row) => row.reference))];

    const now = new Date().toISOString();
    const attempt = attempts + 1;
    const { error: updateError } = await sb
      .from("payments")
      .update({
        proof_url: options.proofUrl,
        proof_sha256: options.sha256,
        proof_uploaded_at: now,
        proof_attempts: attempt,
        proof_rejected_at: null,
        proof_rejection_reason: null,
        updated_at: now,
      })
      .eq("id", payment.id);
    if (updateError) throw updateError;

    await sb.from("payment_events").insert({
      payment_id: payment.id,
      event_id: `manual:${order.reference}:proof:${attempt}:${options.sha256.slice(0, 16)}`,
      event_type: "manual.proof_uploaded",
      payload: {
        proof_url: options.proofUrl,
        sha256: options.sha256,
        attempt,
        duplicate_of: duplicateOf,
      },
    });

    if (duplicateOf.length > 0) {
      console.warn(
        JSON.stringify({
          event: "manual_proof_duplicate",
          reference: order.reference,
          duplicateOf,
        })
      );
    }

    const { notifyManualPaymentEmail } = await import(
      "@/modules/mail/OrderMail.server"
    );
    void notifyManualPaymentEmail({
      orderId: order.id,
      kind: "proof_received",
      attempt,
      duplicateOf,
    });

    return { ok: true, proofUrl: options.proofUrl, duplicateOf, attempt };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "attach_payment_proof_failed",
        reference: options.reference,
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return {
      ok: false,
      error: "unavailable",
      message: "No pudimos guardar el comprobante",
    };
  }
}

export type VerifyManualResult =
  | { ok: true }
  | { ok: false; error: string };

const BANK_REFERENCE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9 ._/-]{3,63}$/;

export function normalizeBankReference(value: string): string {
  return value.trim().replace(/\s+/g, " ");
}

/**
 * Ops confirma que el dinero entró a la cuenta.
 *
 * Controles: el monto visto en el banco debe ser EXACTO al del pedido, y el
 * número de transacción bancaria no puede haber respaldado otro pedido
 * (índice único en DB). Aprueba el pago, confirma el pedido y descuenta stock.
 */
export async function verifyManualPayment(options: {
  orderId: string;
  actor: string;
  receivedAmountCop: number;
  bankReference: string;
}): Promise<VerifyManualResult> {
  if (!hasDatabaseEnv()) {
    return { ok: false, error: "Base de datos no disponible" };
  }

  const bankReference = normalizeBankReference(options.bankReference);
  if (!BANK_REFERENCE_PATTERN.test(bankReference)) {
    return {
      ok: false,
      error: "Escribí el número de la transacción tal como aparece en el banco (4 a 64 caracteres).",
    };
  }
  if (!Number.isInteger(options.receivedAmountCop) || options.receivedAmountCop <= 0) {
    return { ok: false, error: "Monto recibido inválido" };
  }

  try {
    const sb = getDb();
    const { data: order, error: orderError } = await sb
      .from("orders")
      .select("id, status, reference, subtotal_cop")
      .eq("id", options.orderId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return { ok: false, error: "Pedido no encontrado" };
    if (order.status !== "pending_payment") {
      return {
        ok: false,
        error: "El pedido no está esperando verificación de pago",
      };
    }

    const { data: payment, error: payError } = await sb
      .from("payments")
      .select("id, provider, status, proof_url, proof_sha256, amount_cop")
      .eq("order_id", order.id)
      .eq("provider", "manual")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (payError) throw payError;
    if (!payment) {
      return { ok: false, error: "No hay pago manual asociado" };
    }
    if (!payment.proof_url) {
      return {
        ok: false,
        error: "Todavía no hay comprobante adjunto",
      };
    }
    if (payment.status === "approved") {
      return { ok: false, error: "Este pago ya estaba aprobado" };
    }

    const expected = Number(order.subtotal_cop);
    if (options.receivedAmountCop !== expected) {
      return {
        ok: false,
        error: `El monto no coincide: el pedido es por ${expected.toLocaleString("es-CO")} COP y anotaste ${options.receivedAmountCop.toLocaleString("es-CO")} COP. No apruebes hasta aclarar la diferencia.`,
      };
    }

    const [reused] = await dbQuery<{ reference: string }>(
      `SELECT reference FROM public.payments
        WHERE provider = 'manual'
          AND lower(bank_reference) = lower($1)
          AND id <> $2
        LIMIT 1`,
      [bankReference, payment.id]
    );
    if (reused) {
      return {
        ok: false,
        error: `Esa transacción bancaria ya respaldó el pedido ${reused.reference}. Posible comprobante reutilizado.`,
      };
    }

    const { error: stampError } = await sb
      .from("payments")
      .update({
        bank_reference: bankReference,
        verified_amount_cop: options.receivedAmountCop,
        verified_by: options.actor,
        updated_at: new Date().toISOString(),
      })
      .eq("id", payment.id);
    if (stampError) {
      if (stampError.code === POSTGRES_UNIQUE_VIOLATION) {
        return {
          ok: false,
          error: "Esa transacción bancaria ya respaldó otro pedido.",
        };
      }
      throw stampError;
    }

    const eventId = `manual:${order.reference}:verified:${payment.id}`;
    const { error: eventError } = await sb.from("payment_events").insert({
      payment_id: payment.id,
      event_id: eventId,
      event_type: "manual.verified",
      payload: {
        actor: options.actor,
        proof_url: payment.proof_url,
        proof_sha256: payment.proof_sha256,
        bank_reference: bankReference,
        received_amount_cop: options.receivedAmountCop,
      },
    });
    if (eventError) {
      if (eventError.code === POSTGRES_UNIQUE_VIOLATION) {
        return { ok: false, error: "Esta verificación ya se procesó" };
      }
      throw eventError;
    }

    const { error: paymentRpcError } = await sb.rpc(
      "transition_payment_status",
      {
        p_payment_id: payment.id,
        p_to: "approved",
        p_reason: "manual:verified",
        p_actor: options.actor,
        p_provider_transaction_id: bankReference,
      }
    );
    if (paymentRpcError) throw paymentRpcError;

    const { error: orderRpcError } = await sb.rpc("transition_order_status", {
      p_order_id: order.id,
      p_to: "confirmed",
      p_reason: "manual:verified",
      p_actor: options.actor,
    });
    if (orderRpcError) throw orderRpcError;

    // Si la reserva de stock venció mientras llegaba el pago, se vuelve a apartar
    // antes de descontar (reserve_inventory es idempotente).
    await reserveInventory(order.id, 60);
    await commitInventory(order.id);
    const { notifyOrderStatusEmail } = await import(
      "@/modules/mail/OrderMail.server"
    );
    void notifyOrderStatusEmail({ orderId: order.id, status: "confirmed" });

    return { ok: true };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "verify_manual_payment_failed",
        orderId: options.orderId,
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return {
      ok: false,
      error:
        error instanceof Error && error.message.includes("invalid_order_transition")
          ? "Ese cambio de estado no está permitido"
          : "No pudimos verificar el pago",
    };
  }
}

/**
 * Ops rechaza el comprobante (ilegible, monto distinto, no aparece en el banco).
 * El pedido sigue apartado en "por pagar" y el cliente puede subir otro.
 */
export async function rejectManualPaymentProof(options: {
  orderId: string;
  actor: string;
  reason: string;
}): Promise<VerifyManualResult> {
  if (!hasDatabaseEnv()) {
    return { ok: false, error: "Base de datos no disponible" };
  }
  const reason = options.reason.trim().slice(0, 280);
  if (reason.length < 5) {
    return { ok: false, error: "Contale al cliente el motivo (mínimo 5 caracteres)." };
  }

  try {
    const sb = getDb();
    const { data: order, error: orderError } = await sb
      .from("orders")
      .select("id, status, reference")
      .eq("id", options.orderId)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return { ok: false, error: "Pedido no encontrado" };
    if (order.status !== "pending_payment") {
      return { ok: false, error: "El pedido ya no está esperando el pago" };
    }

    const { data: payment, error: payError } = await sb
      .from("payments")
      .select("id, status, proof_url, proof_attempts")
      .eq("order_id", order.id)
      .eq("provider", "manual")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (payError) throw payError;
    if (!payment?.proof_url) {
      return { ok: false, error: "No hay comprobante para rechazar" };
    }
    if (payment.status === "approved") {
      return { ok: false, error: "Este pago ya estaba aprobado" };
    }

    const now = new Date().toISOString();
    const { error: updateError } = await sb
      .from("payments")
      .update({
        proof_url: null,
        proof_rejected_at: now,
        proof_rejection_reason: reason,
        updated_at: now,
      })
      .eq("id", payment.id);
    if (updateError) throw updateError;

    const attempt = Number(payment.proof_attempts ?? 1);
    await sb.from("payment_events").insert({
      payment_id: payment.id,
      event_id: `manual:${order.reference}:rejected:${attempt}`,
      event_type: "manual.proof_rejected",
      payload: {
        actor: options.actor,
        reason,
        rejected_proof_url: payment.proof_url,
      },
    });

    const { notifyManualPaymentEmail } = await import(
      "@/modules/mail/OrderMail.server"
    );
    void notifyManualPaymentEmail({
      orderId: order.id,
      kind: "proof_rejected",
      reason,
      attempt,
    });

    return { ok: true };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "reject_manual_proof_failed",
        orderId: options.orderId,
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return { ok: false, error: "No pudimos rechazar el comprobante" };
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
  const transaction = readTransaction(event);
  if (!transaction) return "malformed";
  return applyWompiTransactionView(transaction, {
    eventType: event.event,
    actor: "wompi_webhook",
    payload: redactPaymentPayload(event.data),
  });
}

export async function applyWompiTransactionView(
  transaction: WompiTransactionView,
  options: {
    eventType: string;
    actor: string;
    payload?: Json;
  }
): Promise<WebhookOutcome> {
  if (!hasDatabaseEnv()) return "unavailable";

  try {
    const sb = getDb();

    const { data: order, error: orderError } = await sb
      .from("orders")
      .select("id, subtotal_cop")
      .eq("reference", transaction.reference)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return "unknown_reference";

    const expectedCents = copToCents(order.subtotal_cop);
    if (transaction.amountInCents !== expectedCents) {
      console.error(
        JSON.stringify({
          event: "wompi_amount_mismatch",
          reference: transaction.reference,
          expectedCents,
          receivedCents: transaction.amountInCents,
        })
      );
      return "amount_mismatch";
    }

    const paymentId = await ensurePayment({
      orderId: order.id,
      reference: transaction.reference,
      amountCop: order.subtotal_cop,
    });
    if (!paymentId) return "unavailable";

    const { error: eventError } = await sb.from("payment_events").insert({
      payment_id: paymentId,
      event_id: buildEventId(transaction),
      event_type: options.eventType,
      payload: options.payload ?? { status: transaction.status },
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
      p_actor: options.actor,
      p_provider_transaction_id: transaction.id,
    });
    if (paymentRpcError) throw paymentRpcError;

    const { error: orderRpcError } = await sb.rpc("transition_order_status", {
      p_order_id: order.id,
      p_to: orderStatus,
      p_reason: `wompi:${transaction.status}`,
      p_actor: options.actor,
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
        event: "wompi_apply_failed",
        transactionId: transaction.id,
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    throw error;
  }
}

/** After redirect: confirm against Wompi if the webhook has not arrived yet. */
export async function confirmWompiFromProvider(options: {
  reference: string;
  transactionId: string;
}): Promise<WebhookOutcome | "skipped"> {
  const env = getServerEnv();
  if (!env.wompiPrivateKey || !env.wompiPublicKey) return "skipped";

  const transaction = await fetchWompiTransaction({
    transactionId: options.transactionId,
    privateKey: env.wompiPrivateKey,
    publicKey: env.wompiPublicKey,
  });
  if (!transaction) return "malformed";
  if (transaction.reference !== options.reference) return "unknown_reference";

  return applyWompiTransactionView(transaction, {
    eventType: "transaction.retrieved",
    actor: "wompi_api",
    payload: { status: transaction.status },
  });
}

export interface PublicCheckoutPaymentStatus {
  reference: string;
  orderStatus: string;
  paymentStatus: string | null;
  paid: boolean;
  failed: boolean;
}

/**
 * Public, non-PII snapshot so the checkout can wait for the Wompi webhook
 * after redirect. The reference is the capability token.
 */
export async function getPublicCheckoutPaymentStatus(
  reference: string
): Promise<PublicCheckoutPaymentStatus | null> {
  if (!hasDatabaseEnv()) return null;
  try {
    const sb = getDb();
    const { data: order, error: orderError } = await sb
      .from("orders")
      .select("id, reference, status")
      .eq("reference", reference)
      .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return null;

    const { data: payment, error: payError } = await sb
      .from("payments")
      .select("status, provider")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (payError) throw payError;

    const paymentStatus = payment?.status ?? null;
    const paid = paymentStatus === "approved";
    const failed =
      paymentStatus === "declined" ||
      paymentStatus === "voided" ||
      paymentStatus === "error" ||
      order.status === "cancelled";

    return {
      reference: order.reference,
      orderStatus: order.status,
      paymentStatus,
      paid,
      failed: failed && !paid,
    };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "checkout_status_lookup_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return null;
  }
}
