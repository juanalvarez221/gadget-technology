#!/usr/bin/env node
/**
 * Verifica Gmail SMTP y, si VERIFY_MAIL_LIVE=1, envía un correo de prueba.
 * Nunca imprime SMTP_PASS ni el cuerpo del mail.
 */
import nodemailer from "nodemailer";
import { createReport, present, read } from "./_lib.mjs";

async function main() {
  const report = createReport("verify:mail");
  const live = read("VERIFY_MAIL_LIVE") === "1";

  const emailsEnabled = ["1", "true", "on", "yes"].includes(
    (read("EMAILS_ENABLED") ?? "").toLowerCase()
  );
  const host = read("SMTP_HOST");
  const user = read("SMTP_USER");
  const pass = read("SMTP_PASS");
  const from = read("EMAIL_FROM");
  const port = Number(read("SMTP_PORT") ?? "465");
  const secureRaw = (read("SMTP_SECURE") ?? "true").toLowerCase();
  const secure = !["0", "false", "off", "no"].includes(secureRaw);

  if (!emailsEnabled) {
    report.blocked("EMAILS_ENABLED", "off — enable to send transactional mail");
    return report.finish();
  }

  if (!host || !user || !pass || !from) {
    report.fail(
      "SMTP",
      "need SMTP_HOST, SMTP_USER, SMTP_PASS and EMAIL_FROM"
    );
    return report.finish();
  }

  report.ok("EMAIL_FROM", from.includes(user) ? from : `${from} (user=${user})`);
  report.ok("SMTP_HOST", `${host}:${port} secure=${secure}`);

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  try {
    await transporter.verify();
    report.ok("SMTP_AUTH", "Gmail accepted credentials");
  } catch (error) {
    report.fail(
      "SMTP_AUTH",
      error instanceof Error ? error.message : "verify failed"
    );
    return report.finish();
  }

  if (!live) {
    report.ok(
      "SEND",
      "skipped (set VERIFY_MAIL_LIVE=1 to deliver a real test message)"
    );
    return report.finish();
  }

  const to = (read("MAIL_TEST_TO") ?? user).trim().toLowerCase();
  try {
    const info = await transporter.sendMail({
      from,
      to,
      subject: "[Gadget] Prueba SMTP — correo operativo",
      text:
        "Este es un correo de prueba de Gadget Technology.\n" +
        "Si lo recibís, el envío transaccional por Gmail SMTP está listo.\n",
      html:
        "<p>Este es un correo de prueba de <strong>Gadget Technology</strong>.</p>" +
        "<p>Si lo recibís, el envío transaccional por Gmail SMTP está listo.</p>",
      replyTo: read("EMAIL_REPLY_TO") || undefined,
    });
    report.ok(
      "SEND",
      `delivered to inbox (messageId present=${Boolean(info.messageId)})`
    );
  } catch (error) {
    report.fail(
      "SEND",
      error instanceof Error ? error.message : "send failed"
    );
  }

  return report.finish();
}

main().catch((error) => {
  console.error("[verify:mail] fatal:", error instanceof Error ? error.message : error);
  process.exit(1);
});
