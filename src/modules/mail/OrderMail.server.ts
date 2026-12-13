import "server-only";
import { randomBytes } from "node:crypto";
import { SHIPPING_ZONE_LABEL, type ShippingZone } from "@/lib/commerce/shipping";
import { getDb } from "@/lib/db/client.server";
import { hasDatabaseEnv, manualPaymentReservationMinutes } from "@/lib/env.server";
import { formatMoney } from "@/lib/formatMoney";
import { logger } from "@/lib/observability/logger";
import {
  getOrderJourneySteps,
  getOrderStatusCopy,
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";
import { getOrderPresentation } from "@/modules/commerce/orderDisplay";
import {
  getEmailBrand,
  getOpsNotifyEmail,
  isTransactionalEmailConfigured,
} from "@/modules/mail/emailConfig.server";
import { sendTransactionalEmail } from "@/modules/mail/MailTransport.server";
import {
  renderOrderStatusEmail,
  type OrderMailModel,
} from "@/modules/mail/templates/orderEmail";

type ShippingSnapshot = {
  firstName?: string;
  lastName?: string;
  region?: string;
  city?: string;
  address?: string;
  address2?: string | null;
  paymentMethod?: string;
};

export type OrderMailOrder = {
  id: string;
  reference: string;
  status: string;
  subtotal_cop: number;
  shipping_cop?: number | null;
  shipping_zone?: string | null;
  discount_cop?: number | null;
  coupon_code?: string | null;
  customer_email: string;
  customer_phone: string | null;
  customer_document: string | null;
  shipping_snapshot: ShippingSnapshot | null;
  survey_sent_at: string | null;
};

export type OrderMailItem = {
  product_name: string;
  quantity: number;
  unit_price_cop: number;
};

const ORDER_COLUMNS =
  "id, reference, status, subtotal_cop, shipping_cop, shipping_zone, discount_cop, coupon_code, customer_email, customer_phone, customer_document, shipping_snapshot, survey_sent_at";

/** Cada correo que puede salir por un pedido. */
export type OrderMailKind =
  | { kind: "status"; status: string; surveyUrl?: string }
  | { kind: "ops_new_order" }
  | { kind: "ops_order_created" }
  | { kind: "awaiting_proof" }
  | { kind: "proof_received"; attempt: number; duplicateOf: string[] }
  | { kind: "proof_rejected"; attempt: number; reason?: string };

export interface ComposedOrderMail {
  audience: "customer" | "ops";
  subject: string;
  dedupeKey: string;
  template: string;
  model: OrderMailModel;
}

function paymentLabel(method: string | undefined): string | undefined {
  if (method === "cod") return "Contraentrega";
  if (method === "wompi") return "Wompi";
  if (method === "manual") return "Transferencia bancaria";
  return undefined;
}

function paymentSliceForMail(
  method: string | undefined,
  status: string
): Parameters<typeof getOrderPresentation>[1] {
  const normalized =
    method === "cod" || method === "wompi" || method === "manual"
      ? method
      : "unknown";
  const s = normalizeOrderStatus(status);
  const pastPending = s !== "pending_payment" && s !== "draft";
  if ((normalized === "wompi" || normalized === "manual") && pastPending) {
    return { method: normalized, providerStatus: "approved" };
  }
  return { method: normalized };
}

function snapshotOf(order: OrderMailOrder): ShippingSnapshot {
  return (order.shipping_snapshot ?? {}) as ShippingSnapshot;
}

function fullName(order: OrderMailOrder): string {
  const snap = snapshotOf(order);
  return (
    [snap.firstName, snap.lastName].filter(Boolean).join(" ").trim() ||
    order.customer_email
  );
}

function cityOf(order: OrderMailOrder): string {
  const snap = snapshotOf(order);
  return [snap.city, snap.region].filter(Boolean).join(", ") || "dirección registrada";
}

function firstSentence(text: string): string {
  const match = /^(.+?[.!?])(\s|$)/.exec(text.trim());
  return (match?.[1] ?? text).slice(0, 140);
}

function totalsFor(order: OrderMailOrder, items: OrderMailItem[]) {
  const merchandise = items.reduce(
    (sum, item) => sum + item.unit_price_cop * item.quantity,
    0
  );
  const discount = Math.max(0, Number(order.discount_cop ?? 0));
  const shipping = Math.max(0, Number(order.shipping_cop ?? 0));
  const zone = order.shipping_zone as ShippingZone | null | undefined;

  const lines: { label: string; value: string }[] = [];
  if (discount > 0) {
    lines.push({
      label: order.coupon_code ? `Descuento (${order.coupon_code})` : "Descuento",
      value: `−${formatMoney(discount)}`,
    });
  }
  if (zone && SHIPPING_ZONE_LABEL[zone]) {
    lines.push({
      label: `Envío · ${SHIPPING_ZONE_LABEL[zone]}`,
      value: shipping > 0 ? formatMoney(shipping) : "Gratis",
    });
  } else if (shipping > 0) {
    lines.push({ label: "Envío", value: formatMoney(shipping) });
  }

  return {
    totalLines:
      lines.length > 0
        ? [{ label: "Productos", value: formatMoney(merchandise) }, ...lines]
        : [],
    totalLabel: formatMoney(order.subtotal_cop),
  };
}

function baseModel(
  order: OrderMailOrder,
  items: OrderMailItem[],
  status: string,
  audience: "customer" | "ops"
): OrderMailModel {
  const snap = snapshotOf(order);
  const brand = getEmailBrand();
  const view = getOrderPresentation(status, paymentSliceForMail(snap.paymentMethod, status));
  const payLabel = paymentLabel(snap.paymentMethod);
  const totals = totalsFor(order, items);

  return {
    brandName: brand.brandName,
    siteUrl: brand.siteUrl,
    customerFirstName: snap.firstName?.trim() ?? "",
    reference: order.reference,
    headline: view.customerHeadline,
    intro: view.customerBody,
    statusLabel: audience === "ops" ? view.primaryLabel : view.customerStatusLabel,
    journey: getOrderJourneySteps(status, {
      confirmedLabel: view.journeyConfirmedLabel,
    }),
    items: items.map((item) => ({
      name: item.product_name,
      quantity: item.quantity,
      unitPriceLabel: formatMoney(item.unit_price_cop),
      lineTotalLabel: formatMoney(item.unit_price_cop * item.quantity),
    })),
    subtotalLabel: totals.totalLabel,
    totalLines: totals.totalLines,
    paymentLabel: payLabel,
    shippingLines: [
      [snap.firstName, snap.lastName].filter(Boolean).join(" "),
      snap.address ?? "",
      snap.address2 ?? "",
      [snap.city, snap.region].filter(Boolean).join(", "),
    ].filter((line) => line.trim().length > 0),
    metaLines:
      audience === "ops"
        ? [
            fullName(order),
            order.customer_email,
            order.customer_phone ? `Tel/WhatsApp: ${order.customer_phone}` : "",
            order.customer_document ? `Cédula: ${order.customer_document}` : "",
          ].filter((line) => line.trim().length > 0)
        : undefined,
    supportHint:
      audience === "ops"
        ? "Aviso interno de la tienda · no lo reenvíes al cliente."
        : brand.supportHint,
    audience,
  };
}

/**
 * Arma asunto, contenido y llave de deduplicación de cada correo. Puro (salvo
 * la marca/URL del sitio): lo usan el envío real, los tests y `mail:preview`.
 */
export function composeOrderMail(
  order: OrderMailOrder,
  items: OrderMailItem[],
  mail: OrderMailKind
): ComposedOrderMail {
  const brand = getEmailBrand();
  const ref = order.reference;
  const total = formatMoney(order.subtotal_cop);
  const name = fullName(order);
  const city = cityOf(order);
  const trackUrl = `${brand.siteUrl}/pedido?ref=${encodeURIComponent(ref)}`;
  const panelAction = {
    lead: "Gestionalo desde el panel de pedidos:",
    label: "Abrir pedido",
    url: `${brand.siteUrl}/dashboard/orders?q=${encodeURIComponent(ref)}`,
  };
  const units = items.reduce((sum, item) => sum + item.quantity, 0);
  const unitsLabel = `${units} ${units === 1 ? "producto" : "productos"}`;
  const reserveHours = Math.round(manualPaymentReservationMinutes() / 60);

  switch (mail.kind) {
    case "status": {
      const status = normalizeOrderStatus(mail.status);
      const snap = snapshotOf(order);
      const view = getOrderPresentation(status, paymentSliceForMail(snap.paymentMethod, status));
      const model = baseModel(order, items, status, "customer");
      return {
        audience: "customer",
        subject: `${view.customerSubject} · ${ref}`,
        dedupeKey: `order:${order.id}:status:${status}`,
        template: `order_status:${status}`,
        model: {
          ...model,
          preheader: firstSentence(view.customerBody),
          surveyUrl: mail.surveyUrl,
          action: mail.surveyUrl
            ? undefined
            : {
                lead: "Seguí tu pedido cuando quieras con la referencia y tu cédula.",
                label: "Ver mi pedido",
                url: trackUrl,
              },
        },
      };
    }

    case "ops_new_order": {
      const method = snapshotOf(order).paymentMethod;
      const model = baseModel(order, items, "confirmed", "ops");
      const copy =
        method === "manual"
          ? {
              subject: `Pago verificado · listo para despachar · ${total} · ${ref}`,
              headline: "Pago verificado: a preparar",
              intro: `La transferencia de ${name} por ${total} quedó aprobada y el stock ya se descontó. Seguí con la preparación y el despacho a ${city}.`,
            }
          : method === "wompi"
            ? {
                subject: `Nuevo pedido pagado · ${total} · ${ref}`,
                headline: "Nuevo pedido pagado",
                intro: `${name} pagó ${total} con Wompi (${unitsLabel}). Alistá el equipo y despachá a ${city}.`,
              }
            : {
                subject: `Nuevo pedido contraentrega · ${total} · ${ref}`,
                headline: "Nuevo pedido contraentrega",
                intro: `${name} pidió ${unitsLabel} por ${total} para pagar al recibir en ${city}. Confirmá con el cliente por WhatsApp o llamada antes de despachar y alistá el equipo.`,
              };
      return {
        audience: "ops",
        subject: copy.subject,
        dedupeKey: `order:${order.id}:new_order:ops`,
        template: "order_new_ops",
        model: {
          ...model,
          headline: copy.headline,
          intro: copy.intro,
          statusLabel: "Por despachar",
          preheader: `${name} · ${city} · ${total}`,
          action: panelAction,
        },
      };
    }

    case "ops_order_created": {
      const model = baseModel(order, items, "pending_payment", "ops");
      return {
        audience: "ops",
        subject: `Nuevo pedido · esperando transferencia · ${total} · ${ref}`,
        dedupeKey: `order:${order.id}:created:ops`,
        template: "order_created_ops",
        model: {
          ...model,
          headline: "Nuevo pedido: falta el pago",
          intro: `${name} pidió ${unitsLabel} por ${total} y eligió transferencia bancaria. Todavía no está pagado: el stock queda apartado ${reserveHours} horas. Te avisamos apenas suba el comprobante. No despaches antes de ver el dinero en el banco.`,
          statusLabel: "Esperando pago",
          preheader: `${name} · ${city} · ${total} · pendiente de transferencia`,
          action: panelAction,
        },
      };
    }

    case "awaiting_proof": {
      const model = baseModel(order, items, "pending_payment", "customer");
      return {
        audience: "customer",
        subject: `Recibimos tu pedido: falta el pago · ${ref}`,
        dedupeKey: `order:${order.id}:manual:awaiting_proof`,
        template: "manual_awaiting_proof",
        model: {
          ...model,
          headline: "Tu pedido está apartado",
          intro: `Para despacharlo, transferí exactamente ${total} (incluye el envío) a la cuenta que te mostramos al finalizar la compra y subí el comprobante. Te lo apartamos ${reserveHours} horas. Apenas veamos el dinero en la cuenta, confirmamos y preparamos el envío. Si tu banco lo permite, poné la referencia ${ref} en el concepto.`,
          statusLabel: "Esperando pago",
          preheader: `Transferí ${total} y subí el comprobante para que despachemos tu pedido.`,
          action: {
            lead: "¿Ya transferiste? Subí el comprobante. Ahí también ves los datos de la cuenta.",
            label: "Subir comprobante",
            url: trackUrl,
          },
          supportHint: `${brand.supportHint} Nunca te vamos a pedir que transfieras a otra cuenta por WhatsApp ni por correo.`,
        },
      };
    }

    case "proof_received": {
      const model = baseModel(order, items, "pending_payment", "ops");
      const duplicate =
        mail.duplicateOf.length > 0
          ? `ALERTA: el mismo archivo ya se subió en ${mail.duplicateOf.join(", ")}. `
          : "";
      return {
        audience: "ops",
        subject: `${duplicate ? "ALERTA duplicado · " : ""}Comprobante por validar · ${total} · ${ref}`,
        dedupeKey: `order:${order.id}:proof:${mail.attempt}:ops`,
        template: "manual_proof_ops",
        model: {
          ...model,
          headline: "Comprobante por validar",
          intro: `${duplicate}${name} subió el comprobante de transferencia (intento ${mail.attempt}). Antes de aprobar, confirmá en el banco que entraron exactamente ${total} y anotá el número de la transacción.`,
          statusLabel: "Pago en revisión",
          preheader: `${name} · ${total} · revisá el extracto antes de aprobar`,
          action: { ...panelAction, lead: "Validalo o rechazalo desde el panel:" },
          supportHint: "Aviso interno · nunca apruebes solo con la captura: verificá el extracto.",
        },
      };
    }

    case "proof_rejected": {
      const model = baseModel(order, items, "pending_payment", "customer");
      const reason = mail.reason?.trim().replace(/[.\s]+$/, "");
      return {
        audience: "customer",
        subject: `No pudimos validar tu comprobante · ${ref}`,
        dedupeKey: `order:${order.id}:manual:rejected:${mail.attempt}`,
        template: "manual_proof_rejected",
        model: {
          ...model,
          headline: "Revisemos tu pago",
          intro: `Revisamos el comprobante del pedido y no pudimos confirmar el pago${reason ? `: ${reason}.` : "."} Tu pedido sigue apartado. Si ya transferiste, subí un comprobante legible con el valor exacto de ${total}.`,
          statusLabel: "Pago sin confirmar",
          preheader: "No pudimos confirmar tu transferencia. Subí un comprobante nuevo.",
          action: {
            lead: "Podés subir un nuevo comprobante aquí:",
            label: "Subir comprobante",
            url: trackUrl,
          },
        },
      };
    }
  }
}

async function claimOutbox(input: {
  dedupeKey: string;
  orderId: string;
  template: string;
  toEmail: string;
  subject: string;
}): Promise<"claimed" | "duplicate" | "unavailable"> {
  if (!hasDatabaseEnv()) return "unavailable";
  const sb = getDb();
  const { error } = await sb.from("email_outbox").insert({
    dedupe_key: input.dedupeKey,
    order_id: input.orderId,
    template: input.template,
    to_email: input.toEmail,
    subject: input.subject,
    status: "pending",
  });
  if (!error) return "claimed";
  if (error.code === "23505") return "duplicate";
  logger.warn("mail.outbox_claim_failed", { code: error.code });
  return "unavailable";
}

async function finalizeOutbox(
  dedupeKey: string,
  result: { status: "sent" | "failed" | "skipped"; messageId?: string; errorCode?: string }
) {
  if (!hasDatabaseEnv()) return;
  const sb = getDb();
  await sb
    .from("email_outbox")
    .update({
      status: result.status,
      provider_message_id: result.messageId ?? null,
      error_code: result.errorCode ?? null,
      sent_at: result.status === "sent" ? new Date().toISOString() : null,
    })
    .eq("dedupe_key", dedupeKey);
}

async function ensureFeedbackToken(orderId: string): Promise<string | null> {
  if (!hasDatabaseEnv()) return null;
  const sb = getDb();
  const { data: existing } = await sb
    .from("order_feedback")
    .select("token")
    .eq("order_id", orderId)
    .maybeSingle();
  if (existing?.token) return existing.token;

  const token = randomBytes(24).toString("hex");
  const { error } = await sb.from("order_feedback").insert({
    order_id: orderId,
    token,
  });
  if (error?.code === "23505") {
    const { data: again } = await sb
      .from("order_feedback")
      .select("token")
      .eq("order_id", orderId)
      .maybeSingle();
    return again?.token ?? null;
  }
  if (error) {
    logger.warn("mail.feedback_token_failed", { code: error.code });
    return null;
  }
  return token;
}

async function loadOrder(
  orderId: string
): Promise<{ order: OrderMailOrder; items: OrderMailItem[] } | null> {
  if (!hasDatabaseEnv()) return null;
  const sb = getDb();
  const { data: order, error } = await sb
    .from("orders")
    .select(ORDER_COLUMNS)
    .eq("id", orderId)
    .maybeSingle();
  if (error || !order) return null;

  const { data: items } = await sb
    .from("order_items")
    .select("product_name, quantity, unit_price_cop")
    .eq("order_id", orderId)
    .order("created_at", { ascending: true });

  return {
    order: order as unknown as OrderMailOrder,
    items: (items ?? []) as OrderMailItem[],
  };
}

/** Reclama la llave (una sola vez por correo), envía y deja el resultado en email_outbox. */
async function deliver(
  order: OrderMailOrder,
  composed: ComposedOrderMail,
  to: string
): Promise<"sent" | "failed" | "skipped" | "duplicate"> {
  const claim = await claimOutbox({
    dedupeKey: composed.dedupeKey,
    orderId: order.id,
    template: composed.template,
    toEmail: to,
    subject: composed.subject,
  });
  if (claim === "duplicate") return "duplicate";

  if (!isTransactionalEmailConfigured()) {
    await finalizeOutbox(composed.dedupeKey, {
      status: "skipped",
      errorCode: "emails_disabled",
    });
    logger.warn("mail.skipped_disabled", {
      template: composed.template,
      reference: order.reference,
    });
    return "skipped";
  }

  const rendered = renderOrderStatusEmail(composed.model);
  const sent = await sendTransactionalEmail({
    to,
    subject: composed.subject,
    html: rendered.html,
    text: rendered.text,
    threadKey: `${composed.audience}-${order.reference}`,
  });

  if (sent.ok) {
    await finalizeOutbox(composed.dedupeKey, {
      status: "sent",
      messageId: sent.messageId,
    });
    logger.info("mail.sent", {
      template: composed.template,
      audience: composed.audience,
      reference: order.reference,
    });
    return "sent";
  }

  await finalizeOutbox(composed.dedupeKey, {
    status: sent.code === "disabled" ? "skipped" : "failed",
    errorCode: sent.code,
  });
  logger.error("mail.failed", {
    template: composed.template,
    audience: composed.audience,
    reference: order.reference,
    code: sent.code,
  });
  return sent.code === "disabled" ? "skipped" : "failed";
}

function customerAddress(order: OrderMailOrder): string | null {
  const to = order.customer_email?.trim().toLowerCase();
  return to && to.includes("@") ? to : null;
}

/** Bandeja de la tienda, salvo que sea la misma dirección del cliente. */
function opsAddress(order: OrderMailOrder): string | null {
  const opsTo = getOpsNotifyEmail();
  if (!opsTo || opsTo === customerAddress(order)) return null;
  return opsTo;
}

/**
 * Correo al cliente en cada cambio de estado notificable. Cuando el pedido pasa
 * a confirmado (contraentrega creada, transferencia aprobada o Wompi pagado) la
 * tienda recibe además el aviso para despachar. Nunca lanza.
 */
export async function notifyOrderStatusEmail(input: {
  orderId: string;
  status: string;
}): Promise<void> {
  try {
    const status = normalizeOrderStatus(input.status);
    const copy = getOrderStatusCopy(status);
    if (!copy.notifyCustomer) return;

    const loaded = await loadOrder(input.orderId);
    if (!loaded) return;
    const { order, items } = loaded;

    const customerTo = customerAddress(order);
    if (customerTo) {
      let surveyUrl: string | undefined;
      if (copy.sendSurvey) {
        const token = await ensureFeedbackToken(order.id);
        if (token) surveyUrl = `${getEmailBrand().siteUrl}/encuesta/${token}`;
      }

      const result = await deliver(
        order,
        composeOrderMail(order, items, { kind: "status", status, surveyUrl }),
        customerTo
      );

      if (result === "sent" && copy.sendSurvey && surveyUrl) {
        await getDb()
          .from("orders")
          .update({ survey_sent_at: new Date().toISOString() })
          .eq("id", order.id)
          .is("survey_sent_at", null);
      }
    }

    if (status !== "confirmed") return;
    const opsTo = opsAddress(order);
    if (opsTo) {
      await deliver(order, composeOrderMail(order, items, { kind: "ops_new_order" }), opsTo);
    }
  } catch (error) {
    logger.warn("mail.notify_status_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}

export type ManualPaymentMailKind =
  | "awaiting_proof"
  | "proof_received"
  | "proof_rejected";

/**
 * Correos del flujo de transferencia:
 * - awaiting_proof: al cliente (monto exacto + enlace para subir el comprobante)
 *   y aviso de pedido nuevo a la tienda.
 * - proof_received: a la tienda, para que alguien lo valide.
 * - proof_rejected: al cliente, con el motivo y el enlace para subir otro.
 * Nunca lanza: un fallo de correo no rompe el pedido.
 */
export async function notifyManualPaymentEmail(input: {
  orderId: string;
  kind: ManualPaymentMailKind;
  reason?: string;
  attempt?: number;
  duplicateOf?: string[];
}): Promise<void> {
  try {
    const loaded = await loadOrder(input.orderId);
    if (!loaded) return;
    const { order, items } = loaded;
    const attempt = input.attempt ?? 1;

    if (input.kind === "proof_received") {
      const opsTo = opsAddress(order);
      if (!opsTo) return;
      await deliver(
        order,
        composeOrderMail(order, items, {
          kind: "proof_received",
          attempt,
          duplicateOf: input.duplicateOf ?? [],
        }),
        opsTo
      );
      return;
    }

    const customerTo = customerAddress(order);

    if (input.kind === "awaiting_proof") {
      if (customerTo) {
        await deliver(order, composeOrderMail(order, items, { kind: "awaiting_proof" }), customerTo);
      }
      const opsTo = opsAddress(order);
      if (opsTo) {
        await deliver(order, composeOrderMail(order, items, { kind: "ops_order_created" }), opsTo);
      }
      return;
    }

    if (!customerTo) return;
    await deliver(
      order,
      composeOrderMail(order, items, {
        kind: "proof_rejected",
        attempt,
        reason: input.reason,
      }),
      customerTo
    );
  } catch (error) {
    logger.warn("mail.manual_payment_failed", {
      kind: input.kind,
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}
