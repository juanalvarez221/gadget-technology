import "server-only";
import { randomBytes } from "node:crypto";
import { getDb } from "@/lib/db/client.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { formatMoney } from "@/lib/formatMoney";
import { logger } from "@/lib/observability/logger";
import {
  getOrderStatusCopy,
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";
import {
  getEmailBrand,
  isTransactionalEmailConfigured,
} from "@/modules/mail/emailConfig.server";
import { sendTransactionalEmail } from "@/modules/mail/MailTransport.server";
import { renderOrderStatusEmail } from "@/modules/mail/templates/orderEmail";

type ShippingSnapshot = {
  firstName?: string;
  lastName?: string;
  region?: string;
  city?: string;
  address?: string;
  address2?: string | null;
  paymentMethod?: string;
};

function paymentLabel(method: string | undefined): string | undefined {
  if (method === "cod") return "Contraentrega";
  if (method === "wompi") return "Wompi";
  return undefined;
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

/**
 * Sends the customer email for a status transition.
 * Safe to call from webhooks / actions: failures never throw to the caller.
 */
export async function notifyOrderStatusEmail(input: {
  orderId: string;
  status: string;
}): Promise<void> {
  try {
    const status = normalizeOrderStatus(input.status);
    const copy = getOrderStatusCopy(status);
    if (!copy.notifyCustomer) return;
    if (!hasDatabaseEnv()) return;

    const sb = getDb();
    const { data: order, error } = await sb
      .from("orders")
      .select(
        "id, reference, status, subtotal_cop, customer_email, shipping_snapshot, survey_sent_at"
      )
      .eq("id", input.orderId)
      .maybeSingle();
    if (error || !order?.customer_email) return;

    const to = order.customer_email.trim().toLowerCase();
    if (!to.includes("@")) return;

    const subject = `${copy.subject} · ${order.reference}`;
    const dedupeKey = `order:${order.id}:status:${status}`;
    const claim = await claimOutbox({
      dedupeKey,
      orderId: order.id,
      template: `order_status:${status}`,
      toEmail: to,
      subject,
    });
    if (claim === "duplicate") return;

    if (!isTransactionalEmailConfigured()) {
      await finalizeOutbox(dedupeKey, { status: "skipped", errorCode: "emails_disabled" });
      return;
    }

    const { data: items } = await sb
      .from("order_items")
      .select("product_name, quantity, unit_price_cop")
      .eq("order_id", order.id)
      .order("created_at", { ascending: true });

    const snap = (order.shipping_snapshot ?? {}) as ShippingSnapshot;
    const brand = getEmailBrand();

    let surveyUrl: string | undefined;
    if (copy.sendSurvey) {
      const token = await ensureFeedbackToken(order.id);
      if (token) surveyUrl = `${brand.siteUrl}/encuesta/${token}`;
    }

    const rendered = renderOrderStatusEmail({
      brandName: brand.brandName,
      siteUrl: brand.siteUrl,
      customerFirstName: snap.firstName?.trim() || "hola",
      reference: order.reference,
      headline: copy.headline,
      intro: copy.body,
      items: (items ?? []).map((item: { product_name: string; quantity: number; unit_price_cop: number }) => ({
        name: item.product_name,
        quantity: item.quantity,
        unitPriceLabel: formatMoney(item.unit_price_cop),
        lineTotalLabel: formatMoney(item.unit_price_cop * item.quantity),
      })),
      subtotalLabel: formatMoney(order.subtotal_cop),
      paymentLabel: paymentLabel(snap.paymentMethod),
      shippingLines: [
        [snap.firstName, snap.lastName].filter(Boolean).join(" "),
        snap.address ?? "",
        snap.address2 ?? "",
        [snap.city, snap.region].filter(Boolean).join(", "),
      ].filter((line) => line.trim().length > 0),
      surveyUrl,
      supportHint: brand.supportHint,
    });

    const sent = await sendTransactionalEmail({
      to,
      subject,
      html: rendered.html,
      text: rendered.text,
      tags: [
        { name: "template", value: status },
        { name: "reference", value: order.reference.slice(0, 48) },
      ],
    });

    if (sent.ok) {
      await finalizeOutbox(dedupeKey, { status: "sent", messageId: sent.messageId });
      if (copy.sendSurvey && surveyUrl) {
        await sb
          .from("orders")
          .update({ survey_sent_at: new Date().toISOString() })
          .eq("id", order.id)
          .is("survey_sent_at", null);
      }
      return;
    }

    await finalizeOutbox(dedupeKey, {
      status: sent.code === "disabled" ? "skipped" : "failed",
      errorCode: sent.code,
    });
  } catch (error) {
    logger.warn("mail.notify_status_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}
