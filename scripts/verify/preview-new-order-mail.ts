import { writeFileSync } from "node:fs";
import { renderOrderStatusEmail } from "../../src/modules/mail/templates/orderEmail";

const { html } = renderOrderStatusEmail({
  brandName: "Gadget Technology",
  siteUrl: "https://gadgettechnology.co",
  customerFirstName: "Juan",
  reference: "GT-PRUEBA-PREVIEW",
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

writeFileSync("tmp-order-mail-preview.html", html);
console.log("OK → tmp-order-mail-preview.html");
