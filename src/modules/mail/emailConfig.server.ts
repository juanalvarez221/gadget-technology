import "server-only";
import { getServerEnv } from "@/lib/env.server";

function hasSmtpCredentials(): boolean {
  const env = getServerEnv();
  return Boolean(env.smtpHost && env.smtpUser && env.smtpPass && env.emailFrom);
}

/** Transactional mail is off until EMAILS_ENABLED + Gmail/SMTP credentials exist. */
export function isTransactionalEmailConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.emailsEnabled && hasSmtpCredentials());
}

export function getEmailBrand() {
  const env = getServerEnv();
  return {
    from: env.emailFrom ?? "Gadget Technology <gadgettechnologyweb@gmail.com>",
    replyTo: env.emailReplyTo,
    siteUrl: (env.publicSiteUrl ?? "http://localhost:3000").replace(/\/$/, ""),
    brandName: "Gadget Technology",
    supportHint: env.emailReplyTo
      ? "Si necesitás algo, respondé este correo."
      : "Si necesitás algo, escribinos y te ayudamos.",
  };
}

/** Store inbox for order status copies (OPS_NOTIFY_EMAIL → EMAIL_REPLY_TO). */
export function getOpsNotifyEmail(): string | null {
  const env = getServerEnv();
  const raw = (env.opsNotifyEmail ?? env.emailReplyTo ?? "").trim().toLowerCase();
  if (!raw.includes("@")) return null;
  return raw;
}
