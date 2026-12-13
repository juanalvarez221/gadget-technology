/**
 * Order lifecycle: machine statuses + customer-facing copy.
 *
 * Happy path:
 *   pending_payment → confirmed → preparing → shipped → delivered
 * Post-sale survey fires after `delivered` (survey_sent_at), not as a status.
 */

export const ORDER_STATUSES = [
  "draft",
  "pending_payment",
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
  "cancelled",
  "refunded",
  /** @deprecated Prefer `confirmed`. Kept for history / provider aliases. */
  "paid",
  /** @deprecated Prefer `delivered`. Kept for history. */
  "fulfilled",
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

/** Statuses the ops team advances on the customer journey. */
export const FULFILLMENT_STATUSES = [
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
] as const;

export type FulfillmentStatus = (typeof FULFILLMENT_STATUSES)[number];

export interface OrderStatusCopy {
  /** Compact label for admin / tables */
  adminLabel: string;
  /** Email subject (reference appended at send time) */
  subject: string;
  /** Short headline the customer sees */
  headline: string;
  /** Cordial body. one or two sentences max */
  body: string;
  /** Whether this transition should email the customer by default */
  notifyCustomer: boolean;
  /** Whether entering this status should include the post-sale survey */
  sendSurvey: boolean;
}

const COPY: Record<OrderStatus, OrderStatusCopy> = {
  draft: {
    adminLabel: "Borrador",
    subject: "Pedido en borrador",
    headline: "Pedido en borrador",
    body: "Este pedido todavía no está listo para procesarse.",
    notifyCustomer: false,
    sendSurvey: false,
  },
  pending_payment: {
    adminLabel: "Por pagar",
    subject: "Recibimos tu pedido",
    headline: "Pago pendiente",
    body: "Recibimos tu pedido. En cuanto se confirme el pago, seguimos con el envío.",
    notifyCustomer: false,
    sendSurvey: false,
  },
  confirmed: {
    adminLabel: "Por preparar",
    subject: "Confirmamos tu pedido",
    headline: "Pedido confirmado",
    body: "Ya quedó registrado. Lo revisamos y lo preparamos para el envío.",
    notifyCustomer: true,
    sendSurvey: false,
  },
  preparing: {
    adminLabel: "Preparando",
    subject: "Estamos preparando tu pedido",
    headline: "En preparación",
    body: "Estamos armando tu pedido y revisando que todo salga bien.",
    notifyCustomer: true,
    sendSurvey: false,
  },
  shipped: {
    adminLabel: "En transportadora",
    subject: "Tu pedido ya salió",
    headline: "En camino",
    body: "Ya está con la transportadora. En los próximos días debería llegar a tu dirección.",
    notifyCustomer: true,
    sendSurvey: false,
  },
  delivered: {
    adminLabel: "Entregado",
    subject: "Tu pedido llegó",
    headline: "Pedido entregado",
    body: "Ojalá todo haya llegado en orden. Si tenés un minuto, contanos cómo te fue.",
    notifyCustomer: true,
    sendSurvey: true,
  },
  cancelled: {
    adminLabel: "Cancelado",
    subject: "Cancelamos tu pedido",
    headline: "Pedido cancelado",
    body: "Este pedido quedó cancelado. Si fue un error o querés armar otro, escribinos.",
    notifyCustomer: true,
    sendSurvey: false,
  },
  refunded: {
    adminLabel: "Reembolsado",
    subject: "Reembolso listo",
    headline: "Reembolso procesado",
    body: "Ya procesamos el reembolso. Si no lo ves en unos días, avisanos y lo revisamos.",
    notifyCustomer: true,
    sendSurvey: false,
  },
  paid: {
    adminLabel: "Por preparar",
    subject: "Confirmamos tu pedido",
    headline: "Pedido confirmado",
    body: "Ya quedó registrado. Lo revisamos y lo preparamos para el envío.",
    notifyCustomer: true,
    sendSurvey: false,
  },
  fulfilled: {
    adminLabel: "Entregado",
    subject: "Tu pedido llegó",
    headline: "Pedido entregado",
    body: "Ojalá todo haya llegado en orden. Si tenés un minuto, contanos cómo te fue.",
    notifyCustomer: true,
    sendSurvey: true,
  },
};

/** Canonical journey shown to customers (excludes draft / money exceptions). */
export const CUSTOMER_JOURNEY: FulfillmentStatus[] = [
  "confirmed",
  "preparing",
  "shipped",
  "delivered",
];

export function normalizeOrderStatus(status: string): OrderStatus {
  if (status === "paid") return "confirmed";
  if (status === "fulfilled") return "delivered";
  if ((ORDER_STATUSES as readonly string[]).includes(status)) {
    return status as OrderStatus;
  }
  return "draft";
}

export function getOrderStatusCopy(status: string): OrderStatusCopy {
  return COPY[normalizeOrderStatus(status)];
}

export function getOrderStatusAdminLabel(status: string): string {
  return getOrderStatusCopy(status).adminLabel;
}

export type OrderJourneyStepState = "done" | "current" | "upcoming";

/** Customer-facing progress steps for status emails (happy path). */
export function getOrderJourneySteps(
  status: string,
  options?: { confirmedLabel?: string }
): Array<{
  key: FulfillmentStatus;
  label: string;
  state: OrderJourneyStepState;
}> {
  const current = normalizeOrderStatus(status);
  const labels: Record<FulfillmentStatus, string> = {
    confirmed: options?.confirmedLabel ?? "Confirmado",
    preparing: "Preparando",
    shipped: "En camino",
    delivered: "Entregado",
  };

  if (current === "cancelled" || current === "refunded") {
    return CUSTOMER_JOURNEY.map((key) => ({
      key,
      label: labels[key],
      state: "upcoming" as const,
    }));
  }

  const index = CUSTOMER_JOURNEY.indexOf(current as FulfillmentStatus);
  return CUSTOMER_JOURNEY.map((key, i) => {
    let state: OrderJourneyStepState = "upcoming";
    if (index < 0) state = "upcoming";
    else if (i < index) state = "done";
    else if (i === index) state = "current";
    return { key, label: labels[key], state };
  });
}

/** Next step on the happy path, or null at the end / off-path. */
export function nextFulfillmentStatus(
  status: string
): FulfillmentStatus | null {
  const current = normalizeOrderStatus(status);
  const index = CUSTOMER_JOURNEY.indexOf(current as FulfillmentStatus);
  if (index < 0 || index >= CUSTOMER_JOURNEY.length - 1) return null;
  return CUSTOMER_JOURNEY[index + 1] ?? null;
}

export function orderCountsAsRevenue(status: string): boolean {
  const s = normalizeOrderStatus(status);
  return (
    s === "confirmed" ||
    s === "preparing" ||
    s === "shipped" ||
    s === "delivered" ||
    s === "refunded"
  );
}
