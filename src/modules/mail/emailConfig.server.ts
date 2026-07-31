import "server-only";
import { getServerEnv } from "@/lib/env.server";

/** Transactional mail is off until EMAILS_ENABLED + Resend credentials exist. */
export function isTransactionalEmailConfigured(): boolean {
  const env = getServerEnv();
  return Boolean(env.emailsEnabled && env.resendApiKey && env.emailFrom);
}

export function getEmailBrand() {
  const env = getServerEnv();
  return {
    from: env.emailFrom ?? "Gadget Technology <onboarding@resend.dev>",
    replyTo: env.emailReplyTo,
    siteUrl: (env.publicSiteUrl ?? "http://localhost:3000").replace(/\/$/, ""),
    brandName: "Gadget Technology",
    supportHint: env.emailReplyTo
      ? "Si necesitás algo, respondé este correo."
      : "Si necesitás algo, escribinos y te ayudamos.",
  };
}
