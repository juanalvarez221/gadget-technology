import "server-only";
import { getServerEnv } from "@/lib/env.server";
import { logger } from "@/lib/observability/logger";
import { isTransactionalEmailConfigured } from "@/modules/mail/emailConfig.server";

export type MailSendResult =
  | { ok: true; messageId: string }
  | { ok: false; code: "disabled" | "provider_error" | "invalid" };

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  tags?: { name: string; value: string }[];
}): Promise<MailSendResult> {
  if (!isTransactionalEmailConfigured()) {
    return { ok: false, code: "disabled" };
  }

  const env = getServerEnv();
  const to = input.to.trim().toLowerCase();
  if (!to.includes("@")) {
    return { ok: false, code: "invalid" };
  }

  try {
    const { Resend } = await import("resend");
    const resend = new Resend(env.resendApiKey!);
    const { data, error } = await resend.emails.send({
      from: env.emailFrom!,
      to: [to],
      subject: input.subject,
      html: input.html,
      text: input.text,
      replyTo: env.emailReplyTo || undefined,
      tags: input.tags,
    });

    if (error || !data?.id) {
      logger.warn("mail.send_failed", {
        code: error?.name ?? "unknown",
        // never log recipient or body
      });
      return { ok: false, code: "provider_error" };
    }

    return { ok: true, messageId: data.id };
  } catch (error) {
    logger.warn("mail.send_exception", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return { ok: false, code: "provider_error" };
  }
}
