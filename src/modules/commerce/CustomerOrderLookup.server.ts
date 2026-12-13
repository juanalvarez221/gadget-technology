import "server-only";
import { getDb } from "@/lib/db/client.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { getManualPaymentPublicConfig } from "@/lib/commerce/manualPayment";
import { SHIPPING_ETA, type ShippingZone } from "@/lib/commerce/shipping";
import {
  getOrderJourneySteps,
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";
import {
  getOrderPresentation,
  type OrderPaymentMethodKind,
} from "@/modules/commerce/orderDisplay";
import { MAX_PROOF_ATTEMPTS } from "@/modules/commerce/PaymentService.server";

/**
 * Seguimiento público de pedido: referencia + cédula del comprador.
 * Nunca devuelve correo, teléfono ni dirección completa.
 */

export interface CustomerOrderView {
  reference: string;
  status: string;
  headline: string;
  body: string;
  statusLabel: string;
  createdAt: string;
  journey: ReturnType<typeof getOrderJourneySteps>;
  items: { name: string; quantity: number; unitPriceCop: number }[];
  merchandiseCop: number;
  discountCop: number;
  shippingCop: number;
  totalCop: number;
  shippingZone: ShippingZone | null;
  shippingEta: string | null;
  city: string | null;
  paymentMethod: OrderPaymentMethodKind;
  payment: {
    status: string | null;
    proofUploaded: boolean;
    proofUploadedAt: string | null;
    rejectedReason: string | null;
    attemptsLeft: number;
    canUploadProof: boolean;
  };
  /** Datos de la cuenta solo mientras el pedido espera la transferencia. */
  manualPayment: {
    bank: string;
    accountType: string;
    accountNumber: string;
    holder: string;
    key: string;
    qrUrl: string | null;
  } | null;
}

function digitsOnly(value: string | null | undefined): string {
  return (value ?? "").replace(/\D/g, "");
}

function asPaymentMethod(raw: unknown): OrderPaymentMethodKind {
  return raw === "cod" || raw === "manual" || raw === "wompi" ? raw : "unknown";
}

export async function lookupCustomerOrder(input: {
  reference: string;
  document: string;
}): Promise<CustomerOrderView | null> {
  if (!hasDatabaseEnv()) return null;
  const document = digitsOnly(input.document);
  if (document.length < 6) return null;

  const sb = getDb();
  const { data: order, error } = await sb
    .from("orders")
    .select(
      "id, reference, status, created_at, subtotal_cop, merchandise_cop, discount_cop, shipping_cop, shipping_zone, customer_document, shipping_snapshot"
    )
    .eq("reference", input.reference)
    .maybeSingle();
  if (error) throw error;
  if (!order || digitsOnly(order.customer_document) !== document) return null;

  const snap =
    order.shipping_snapshot &&
    typeof order.shipping_snapshot === "object" &&
    !Array.isArray(order.shipping_snapshot)
      ? (order.shipping_snapshot as Record<string, unknown>)
      : {};
  const method = asPaymentMethod(snap.paymentMethod);

  const { data: itemRows } = await sb
    .from("order_items")
    .select("product_name, quantity, unit_price_cop")
    .eq("order_id", order.id)
    .order("created_at", { ascending: true });
  const items = (itemRows ?? []) as {
    product_name: string;
    quantity: number;
    unit_price_cop: number;
  }[];

  const { data: paymentRow } = await sb
    .from("payments")
    .select(
      "status, provider, proof_url, proof_uploaded_at, proof_rejection_reason, proof_attempts"
    )
    .eq("order_id", order.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const payment = paymentRow as {
    status: string;
    provider: string;
    proof_url: string | null;
    proof_uploaded_at: string | null;
    proof_rejection_reason: string | null;
    proof_attempts: number | null;
  } | null;

  const status = normalizeOrderStatus(order.status);
  const view = getOrderPresentation(status, {
    method,
    providerStatus: payment?.status ?? null,
    proofUrl: payment?.proof_url ?? null,
  });

  const attemptsUsed = Number(payment?.proof_attempts ?? 0);
  const awaitingTransfer =
    method === "manual" &&
    status === "pending_payment" &&
    payment?.status !== "approved";
  const canUploadProof =
    awaitingTransfer && attemptsUsed < MAX_PROOF_ATTEMPTS;

  const manualConfig = getManualPaymentPublicConfig();
  const zoneRaw: unknown = order.shipping_zone;
  const zone: ShippingZone | null =
    zoneRaw === "valle_aburra" || zoneRaw === "national" ? zoneRaw : null;

  return {
    reference: order.reference,
    status,
    headline: view.customerHeadline,
    body: view.customerBody,
    statusLabel: view.customerStatusLabel,
    createdAt: order.created_at,
    journey: getOrderJourneySteps(status, {
      confirmedLabel: view.journeyConfirmedLabel,
    }),
    items: items.map((item) => ({
      name: item.product_name,
      quantity: item.quantity,
      unitPriceCop: item.unit_price_cop,
    })),
    merchandiseCop: Number(order.merchandise_cop ?? order.subtotal_cop),
    discountCop: Number(order.discount_cop ?? 0),
    shippingCop: Number(order.shipping_cop ?? 0),
    totalCop: Number(order.subtotal_cop),
    shippingZone: zone,
    shippingEta: zone ? SHIPPING_ETA[zone] : null,
    city: typeof snap.city === "string" ? snap.city : null,
    paymentMethod: method,
    payment: {
      status: payment?.status ?? null,
      proofUploaded: Boolean(payment?.proof_url),
      proofUploadedAt: payment?.proof_uploaded_at ?? null,
      rejectedReason: payment?.proof_url
        ? null
        : (payment?.proof_rejection_reason ?? null),
      attemptsLeft: Math.max(0, MAX_PROOF_ATTEMPTS - attemptsUsed),
      canUploadProof,
    },
    manualPayment: awaitingTransfer
      ? {
          bank: manualConfig.bank,
          accountType: manualConfig.accountType,
          accountNumber: manualConfig.accountNumber,
          holder: manualConfig.holder,
          key: manualConfig.key,
          qrUrl: manualConfig.qrUrl,
        }
      : null,
  };
}
