/**
 * Presentation layer for orders: fulfillment status + payment method.
 * DB statuses stay as-is; labels tell ops/customers what money and stage mean.
 */

import {
  getOrderStatusCopy,
  normalizeOrderStatus,
  type OrderStatus,
} from "@/modules/commerce/orderLifecycle";

export type OrderPaymentMethodKind = "cod" | "wompi" | "manual" | "unknown";

export interface OrderPaymentSlice {
  method: OrderPaymentMethodKind;
  providerStatus?: string | null;
  proofUrl?: string | null;
  approvedAt?: string | null;
}

export type OrderBadgeVariant =
  | "default"
  | "secondary"
  | "success"
  | "warning"
  | "violet";

export interface OrderPresentation {
  /** Badge principal (lista / detalle ops). */
  primaryLabel: string;
  /** Línea corta bajo el badge. */
  detailLabel: string;
  /** Solo journey (sin cobro). */
  fulfillmentLabel: string;
  /** Solo cobro. */
  moneyLabel: string;
  moneyKind:
    | "cod_collect"
    | "online_paid"
    | "online_pending"
    | "manual_review"
    | "manual_awaiting"
    | "na";
  badgeVariant: OrderBadgeVariant;
  /** Email / tracking al cliente. */
  customerStatusLabel: string;
  customerHeadline: string;
  customerBody: string;
  customerSubject: string;
  /** Pantalla post-checkout. */
  checkoutTitle: string;
  checkoutHint: string;
  /** Label para orders.paid_at en ops. */
  paidAtLabel: string;
  /** Primer paso del journey en mails. */
  journeyConfirmedLabel: string;
}

function isOnlineApproved(payment: OrderPaymentSlice): boolean {
  if (payment.method !== "wompi" && payment.method !== "manual") return false;
  return (
    payment.providerStatus === "approved" || Boolean(payment.approvedAt)
  );
}

function baseFulfillmentLabel(status: OrderStatus): string {
  return getOrderStatusCopy(status).adminLabel;
}

function moneyState(payment: OrderPaymentSlice): Pick<
  OrderPresentation,
  "moneyLabel" | "moneyKind"
> {
  if (payment.method === "cod") {
    return {
      moneyLabel: "Contraentrega (cobrás al entregar)",
      moneyKind: "cod_collect",
    };
  }
  if (payment.method === "wompi") {
    if (isOnlineApproved(payment)) {
      return { moneyLabel: "Pagado en Wompi", moneyKind: "online_paid" };
    }
    return {
      moneyLabel: "Wompi: pago pendiente",
      moneyKind: "online_pending",
    };
  }
  if (payment.method === "manual") {
    if (isOnlineApproved(payment)) {
      return {
        moneyLabel: "Pagado (transferencia verificada)",
        moneyKind: "online_paid",
      };
    }
    if (payment.proofUrl) {
      return {
        moneyLabel: "Comprobante en revisión",
        moneyKind: "manual_review",
      };
    }
    return {
      moneyLabel: "Esperando comprobante",
      moneyKind: "manual_awaiting",
    };
  }
  return { moneyLabel: "Pago sin especificar", moneyKind: "na" };
}

/**
 * Smart labels for ops + customer surfaces.
 * Pass payment whenever available; without it falls back to fulfillment-only copy.
 */
export function getOrderPresentation(
  statusRaw: string,
  payment: OrderPaymentSlice = { method: "unknown" }
): OrderPresentation {
  const status = normalizeOrderStatus(statusRaw);
  const copy = getOrderStatusCopy(status);
  const fulfillmentLabel = baseFulfillmentLabel(status);
  const money = moneyState(payment);
  const paidOnline = isOnlineApproved(payment);
  const isCod = payment.method === "cod";

  let primaryLabel = fulfillmentLabel;
  let detailLabel = money.moneyLabel;
  let badgeVariant: OrderBadgeVariant = "secondary";
  let customerStatusLabel = fulfillmentLabel;
  let customerHeadline = copy.headline;
  let customerBody = copy.body;
  let customerSubject = copy.subject;
  let checkoutTitle = "Pedido recibido";
  let checkoutHint = "Te vamos a escribir con el avance.";
  let paidAtLabel = "Pagado";
  let journeyConfirmedLabel = "Confirmado";

  if (isCod) {
    paidAtLabel = "Aceptado*";
    journeyConfirmedLabel = "Contraentrega";
  } else if (payment.method === "wompi") {
    paidAtLabel = paidOnline ? "Pagado Wompi" : "Pago Wompi";
    journeyConfirmedLabel = paidOnline ? "Pagado" : "Confirmado";
  } else if (payment.method === "manual") {
    paidAtLabel = paidOnline ? "Pagado (transferencia)" : "Transferencia";
    journeyConfirmedLabel = paidOnline ? "Pagado" : "Confirmado";
  }

  switch (status) {
    case "pending_payment": {
      badgeVariant = "warning";
      if (payment.method === "wompi") {
        primaryLabel = "Esperando pago Wompi";
        detailLabel = "El cliente aún no completa el cobro online";
        customerStatusLabel = "Esperando pago Wompi";
        customerHeadline = "Pago pendiente en Wompi";
        customerBody =
          "Recibimos tu pedido. En cuanto Wompi confirme el pago, seguimos con el envío.";
        customerSubject = "Completá el pago de tu pedido";
        checkoutTitle = "Completá el pago en Wompi";
        checkoutHint =
          "Cuando el pago quede aprobado, preparamos tu pedido. Si cerraste la ventana, podés retomar desde el correo o WhatsApp.";
      } else if (payment.method === "manual") {
        if (payment.proofUrl) {
          primaryLabel = "Revisar comprobante";
          detailLabel = "Transferencia: el cliente ya subió el soporte";
          customerStatusLabel = "Comprobante en revisión";
          customerHeadline = "Estamos revisando tu pago";
          customerBody =
            "Ya vimos tu comprobante. En cuanto lo verifiquemos, seguimos con el envío.";
          customerSubject = "Estamos revisando tu comprobante";
          checkoutTitle = "Comprobante recibido";
          checkoutHint =
            "Lo revisamos y te confirmamos. Si falta algo, te escribimos.";
        } else {
          primaryLabel = "Esperando comprobante";
          detailLabel = "Transferencia: falta el soporte de pago";
          customerStatusLabel = "Esperando comprobante";
          customerHeadline = "Subí tu comprobante";
          customerBody =
            "Recibimos tu pedido. Subí el comprobante de la transferencia para que lo verifiquemos.";
          customerSubject = "Subí el comprobante de tu pedido";
          checkoutTitle = "Pedido creado: falta el comprobante";
          checkoutHint =
            "Hacé la transferencia y subí el soporte acá mismo para que lo verifiquemos.";
        }
      } else {
        primaryLabel = "Esperando pago";
        detailLabel = "Cobro online pendiente";
        checkoutTitle = "Pedido creado: falta el pago";
        checkoutHint = "Cuando el pago se confirme, seguimos con el envío.";
      }
      break;
    }
    case "confirmed":
    case "paid": {
      badgeVariant = isCod ? "violet" : "success";
      if (isCod) {
        primaryLabel = "Nuevo · contraentrega";
        detailLabel = "Sin cobro online: cobrás al entregar";
        customerStatusLabel = "Contraentrega confirmada";
        customerHeadline = "Pedido confirmado";
        customerBody =
          "Ya quedó registrado. Pagás al recibir. Lo revisamos y lo preparamos para el envío.";
        customerSubject = "Confirmamos tu pedido (contraentrega)";
        checkoutTitle = "Pedido confirmado (contraentrega)";
        checkoutHint =
          "No hay cobro online. Pagás cuando te entreguen. Ya estamos en eso.";
      } else if (payment.method === "wompi" && paidOnline) {
        primaryLabel = "Nuevo · pagado Wompi";
        detailLabel = "Dinero recibido en Wompi";
        customerStatusLabel = "Pagado en Wompi";
        customerHeadline = "Pago recibido";
        customerBody =
          "Ya confirmamos tu pago en Wompi. Lo revisamos y lo preparamos para el envío.";
        customerSubject = "Pago recibido: preparamos tu pedido";
        checkoutTitle = "Pago recibido";
        checkoutHint =
          "Wompi confirmó el cobro. Ya podemos preparar tu pedido.";
      } else if (payment.method === "manual" && paidOnline) {
        primaryLabel = "Nuevo · pagado";
        detailLabel = "Transferencia verificada";
        customerStatusLabel = "Pago verificado";
        customerHeadline = "Pago confirmado";
        customerBody =
          "Ya verificamos tu transferencia. Lo revisamos y lo preparamos para el envío.";
        customerSubject = "Pago confirmado: preparamos tu pedido";
        checkoutTitle = "Pago confirmado";
        checkoutHint =
          "Verificamos tu transferencia. Ya podemos preparar tu pedido.";
      } else {
        primaryLabel = "Confirmado";
        detailLabel = money.moneyLabel;
      }
      break;
    }
    case "preparing": {
      badgeVariant = "default";
      if (isCod) {
        primaryLabel = "Preparando · contraentrega";
        detailLabel = "Cobrás al entregar";
        customerStatusLabel = "En preparación";
        customerBody =
          "Estamos armando tu pedido. Recordá: pagás cuando te lo entreguen.";
      } else if (paidOnline) {
        primaryLabel = "Preparando · ya pagado";
        detailLabel = money.moneyLabel;
        customerStatusLabel = "En preparación";
        customerBody =
          "Estamos armando tu pedido. El pago ya quedó registrado.";
      }
      break;
    }
    case "shipped": {
      badgeVariant = "default";
      if (isCod) {
        primaryLabel = "En camino · cobrar al entregar";
        detailLabel = "Contraentrega";
        customerStatusLabel = "En camino";
        customerBody =
          "Ya está con la transportadora. Pagás al recibir en tu dirección.";
        customerSubject = "Tu pedido ya salió (pagás al recibir)";
      } else if (paidOnline) {
        primaryLabel = "En camino · ya pagado";
        detailLabel = money.moneyLabel;
        customerBody =
          "Ya está con la transportadora. El pago ya estaba confirmado.";
      }
      break;
    }
    case "delivered":
    case "fulfilled": {
      badgeVariant = "success";
      if (isCod) {
        primaryLabel = "Entregado · cobrado en puerta";
        detailLabel = "Contraentrega";
        customerStatusLabel = "Entregado";
        customerBody =
          "Ojalá todo haya llegado en orden. El pago era contraentrega al recibir.";
      } else if (paidOnline) {
        primaryLabel = "Entregado · ya pagado";
        detailLabel = money.moneyLabel;
      }
      break;
    }
    case "cancelled": {
      badgeVariant = "warning";
      primaryLabel = "Cancelado";
      detailLabel = money.moneyLabel;
      break;
    }
    case "refunded": {
      badgeVariant = "warning";
      primaryLabel = "Reembolsado";
      detailLabel = money.moneyLabel;
      break;
    }
    default: {
      primaryLabel = fulfillmentLabel;
      detailLabel = money.moneyLabel;
    }
  }

  return {
    primaryLabel,
    detailLabel,
    fulfillmentLabel,
    moneyLabel: money.moneyLabel,
    moneyKind: money.moneyKind,
    badgeVariant,
    customerStatusLabel,
    customerHeadline,
    customerBody,
    customerSubject,
    checkoutTitle,
    checkoutHint,
    paidAtLabel,
    journeyConfirmedLabel,
  };
}

/** Compact ops badge (back-compat helper). */
export function getOrderOpsPrimaryLabel(
  status: string,
  payment?: OrderPaymentSlice
): string {
  return getOrderPresentation(status, payment).primaryLabel;
}

export function orderStatusBadgeVariant(
  status: string,
  payment?: OrderPaymentSlice
): OrderBadgeVariant {
  return getOrderPresentation(status, payment).badgeVariant;
}
