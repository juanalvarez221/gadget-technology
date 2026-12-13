/**
 * Envía un correo profesional de prueba (plantilla “Nuevo pedido”) a OPS_NOTIFY_EMAIL.
 * Uso: npx tsx --env-file=.env scripts/verify/send-new-order-mail-test.ts
 */
import nodemailer from "nodemailer";
import { renderOrderStatusEmail } from "../../src/modules/mail/templates/orderEmail";

function read(key: string): string {
  return (process.env[key] ?? "").trim();
}

async function main() {
  const to = read("MAIL_TEST_TO") || read("OPS_NOTIFY_EMAIL");
  if (!to) {
    console.error("Definí MAIL_TEST_TO u OPS_NOTIFY_EMAIL para saber a quién enviar la prueba.");
    process.exit(1);
  }
  const host = read("SMTP_HOST");
  const user = read("SMTP_USER");
  const pass = read("SMTP_PASS");
  const from = read("EMAIL_FROM");
  const port = Number(read("SMTP_PORT") || "465");
  const secure = !["0", "false", "off", "no"].includes(
    (read("SMTP_SECURE") || "true").toLowerCase()
  );

  if (!host || !user || !pass || !from) {
    console.error("Faltan SMTP_HOST / SMTP_USER / SMTP_PASS / EMAIL_FROM");
    process.exit(1);
  }

  const reference = `GT-PRUEBA-${Date.now().toString(36).toUpperCase()}`;
  const siteUrl = (read("NEXT_PUBLIC_SITE_URL") || "https://gadgettechnology.co").replace(
    /\/$/,
    ""
  );

  const { html, text } = renderOrderStatusEmail({
    brandName: "Gadget Technology",
    siteUrl,
    customerFirstName: "Juan",
    reference,
    headline: "Nuevo pedido",
    intro:
      "Entró un pedido nuevo de Ana Pérez. Revisá el detalle, confirmá stock y seguí con la preparación.",
    statusLabel: "Nuevo",
    journey: [
      { key: "confirmed", label: "Confirmado", state: "current" },
      { key: "preparing", label: "Preparando", state: "upcoming" },
      { key: "shipped", label: "En camino", state: "upcoming" },
      { key: "delivered", label: "Entregado", state: "upcoming" },
    ],
    items: [
      {
        name: "Diadema gamer Logitech G335",
        quantity: 1,
        unitPriceLabel: "$289.900",
        lineTotalLabel: "$289.900",
      },
      {
        name: "Mouse Logitech G203 Lightsync",
        quantity: 2,
        unitPriceLabel: "$119.900",
        lineTotalLabel: "$239.800",
      },
    ],
    subtotalLabel: "$529.700",
    paymentLabel: "Wompi",
    shippingLines: [
      "Ana Pérez",
      "Calle 100 # 19 – 61, Of. 501",
      "Bogotá, Cundinamarca",
    ],
    metaLines: [
      "ana.perez@ejemplo.com",
      "Tel: +573001112233",
      "Doc: 1020304050",
    ],
    supportHint: "Aviso interno · solo se envía cuando entra un pedido nuevo.",
    audience: "ops",
  });

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: { user, pass },
  });

  const info = await transporter.sendMail({
    from,
    to,
    subject: `Nuevo pedido · ${reference}`,
    html,
    text,
    replyTo: read("EMAIL_REPLY_TO") || undefined,
  });

  console.log(`OK → enviado a ${to}`);
  console.log(`referencia: ${reference}`);
  console.log(`messageId: ${info.messageId ? "presente" : "ausente"}`);
}

main().catch((error) => {
  console.error(
    "FAIL:",
    error instanceof Error ? error.message : String(error)
  );
  process.exit(1);
});
