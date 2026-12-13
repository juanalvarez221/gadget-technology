#!/usr/bin/env node
/**
 * Vista previa de todos los correos de pedido con un pedido de ejemplo.
 *
 *   npm run mail:preview            → escribe los HTML en storage/mail-preview/
 *   npm run mail:preview -- --send  → además los envía a OPS_NOTIFY_EMAIL
 *                                     (asunto con prefijo [PRUEBA])
 *
 * No toca la base de datos ni el outbox: usa el mismo armado y transporte que
 * producción, así que si llegan bien aquí, llegan bien con pedidos reales.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { composeOrderMail } from "../../src/modules/mail/OrderMail.server.ts";
import { sendTransactionalEmail } from "../../src/modules/mail/MailTransport.server.ts";
import { getOpsNotifyEmail } from "../../src/modules/mail/emailConfig.server.ts";
import { renderOrderStatusEmail } from "../../src/modules/mail/templates/orderEmail.ts";

const send = process.argv.includes("--send");

const baseOrder = {
  id: "00000000-0000-4000-8000-000000000001",
  reference: "GT-PRUEBA-1A2B3C4D",
  status: "confirmed",
  subtotal_cop: 2_935_000,
  shipping_cop: 15_000,
  shipping_zone: "valle_aburra",
  discount_cop: 80_000,
  coupon_code: "BIENVENIDA",
  customer_email: "cliente@ejemplo.com",
  customer_phone: "300 123 4567",
  customer_document: "1036123456",
  survey_sent_at: null,
  shipping_snapshot: {
    firstName: "Laura",
    lastName: "Restrepo",
    address: "Cra. 43A #1-50, apto 802",
    city: "Medellín",
    region: "Antioquia",
    paymentMethod: "cod",
  },
};

const items = [
  { product_name: "Portátil Lenovo IdeaPad Slim 3 Ryzen 7 16 GB 512 GB", quantity: 1, unit_price_cop: 2_800_000 },
  { product_name: "Mouse inalámbrico Logitech M185", quantity: 2, unit_price_cop: 100_000 },
];

const manualOrder = {
  ...baseOrder,
  status: "pending_payment",
  shipping_cop: 20_000,
  shipping_zone: "national",
  subtotal_cop: 2_940_000,
  shipping_snapshot: { ...baseOrder.shipping_snapshot, city: "Cali", region: "Valle del Cauca", paymentMethod: "manual" },
};

const cases = [
  ["01-ops-nuevo-contraentrega", baseOrder, { kind: "ops_new_order" }],
  ["02-cliente-confirmado-contraentrega", baseOrder, { kind: "status", status: "confirmed" }],
  ["03-ops-nuevo-transferencia", manualOrder, { kind: "ops_order_created" }],
  ["04-cliente-falta-pago", manualOrder, { kind: "awaiting_proof" }],
  ["05-ops-comprobante", manualOrder, { kind: "proof_received", attempt: 1, duplicateOf: [] }],
  ["06-cliente-comprobante-rechazado", manualOrder, { kind: "proof_rejected", attempt: 1, reason: "El valor no coincide con el total" }],
  ["07-ops-pago-verificado", { ...manualOrder, status: "confirmed" }, { kind: "ops_new_order" }],
  ["08-cliente-en-camino", { ...manualOrder, status: "shipped" }, { kind: "status", status: "shipped" }],
];

const outDir = path.resolve("storage/mail-preview");
mkdirSync(outDir, { recursive: true });

const opsTo = getOpsNotifyEmail();
if (send && !opsTo) {
  console.error("[mail:preview] falta OPS_NOTIFY_EMAIL (o EMAIL_REPLY_TO) para enviar la prueba");
  process.exit(1);
}

let failures = 0;
for (const [name, order, kind] of cases) {
  const composed = composeOrderMail(order, items, kind);
  const { html, text } = renderOrderStatusEmail(composed.model);
  writeFileSync(path.join(outDir, `${name}.html`), html);
  writeFileSync(path.join(outDir, `${name}.txt`), text);
  let status = "html ok";
  if (send) {
    const result = await sendTransactionalEmail({
      to: opsTo,
      subject: `[PRUEBA] ${composed.subject}`,
      html,
      text,
      threadKey: `preview-${name}`,
    });
    status = result.ok ? "enviado" : `FALLÓ (${result.code})`;
    if (!result.ok) failures += 1;
  }
  console.log(`${status.padEnd(18)} ${composed.audience.padEnd(9)} ${composed.subject}`);
}

console.log(`\nHTML en ${outDir}${send ? `\nEnviados a ${opsTo}` : ""}`);
process.exit(failures > 0 ? 1 : 0);
