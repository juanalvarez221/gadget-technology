import "server-only";
import type { Transporter } from "nodemailer";
import { getServerEnv } from "@/lib/env.server";
import { logger } from "@/lib/observability/logger";
import { isTransactionalEmailConfigured } from "@/modules/mail/emailConfig.server";

export type MailSendResult =
  | { ok: true; messageId: string }
  | { ok: false; code: "disabled" | "provider_error" | "invalid" };

const MAX_ATTEMPTS = 3;

/**
 * Una sola conexión reutilizable (pool) por proceso: Gmail limita las sesiones
 * nuevas y abrir una por correo es lo que más falla bajo carga.
 */
let cached: { key: string; transporter: Transporter } | null = null;

async function getTransporter(): Promise<Transporter> {
  const env = getServerEnv();
  const key = [env.smtpHost, env.smtpPort, env.smtpSecure, env.smtpUser].join("|");
  if (cached?.key === key) return cached.transporter;

  const nodemailer = await import("nodemailer");
  const transporter = nodemailer.createTransport({
    host: env.smtpHost!,
    port: env.smtpPort,
    secure: env.smtpSecure,
    auth: { user: env.smtpUser!, pass: env.smtpPass! },
    pool: true,
    maxConnections: 2,
    maxMessages: 50,
    // Sin esto un SMTP colgado retiene el correo hasta 10 minutos.
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  cached?.transporter.close();
  cached = { key, transporter };
  return transporter;
}

type SmtpError = Error & { code?: string; responseCode?: number };

/** Red caída, timeout o 4xx del servidor: vale la pena reintentar. 5xx no. */
export function isTransientSmtpError(error: unknown): boolean {
  const err = error as SmtpError;
  if (typeof err?.responseCode === "number") {
    return err.responseCode >= 400 && err.responseCode < 500;
  }
  return ["ETIMEDOUT", "ECONNECTION", "ESOCKET", "ECONNRESET", "EDNS"].includes(
    err?.code ?? ""
  );
}

function wait(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function sendTransactionalEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  tags?: { name: string; value: string }[];
  /** Agrupa en un mismo hilo todos los correos de un pedido. */
  threadKey?: string;
}): Promise<MailSendResult> {
  if (!isTransactionalEmailConfigured()) {
    return { ok: false, code: "disabled" };
  }

  const env = getServerEnv();
  const to = input.to.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) {
    return { ok: false, code: "invalid" };
  }

  const fromDomain = /@([^>\s]+)/.exec(env.emailFrom ?? "")?.[1] ?? "localhost";
  const threadId = input.threadKey
    ? `<${input.threadKey.replace(/[^a-zA-Z0-9.-]/g, "-")}@${fromDomain}>`
    : undefined;

  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const transporter = await getTransporter();
      const info = await transporter.sendMail({
        from: env.emailFrom!,
        to,
        subject: input.subject,
        html: input.html,
        text: input.text,
        replyTo: env.emailReplyTo || undefined,
        ...(threadId ? { references: threadId, inReplyTo: threadId } : {}),
        headers: {
          "X-Auto-Response-Suppress": "OOF, AutoReply",
          "Auto-Submitted": "auto-generated",
        },
      });

      const messageId =
        typeof info.messageId === "string" && info.messageId.trim()
          ? info.messageId
          : `smtp-${Date.now()}`;
      return { ok: true, messageId };
    } catch (error) {
      const err = error as SmtpError;
      const retry = attempt < MAX_ATTEMPTS && isTransientSmtpError(error);
      logger.warn("mail.send_exception", {
        message: err?.message ?? "unknown",
        code: err?.code,
        responseCode: err?.responseCode,
        attempt,
        willRetry: retry,
        provider: "smtp",
      });
      if (!retry) break;
      // Conexión del pool posiblemente rota: se recrea en el siguiente intento.
      cached?.transporter.close();
      cached = null;
      await wait(attempt * 1_500);
    }
  }
  return { ok: false, code: "provider_error" };
}
