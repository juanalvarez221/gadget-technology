/** E.164 without +. Override with WHATSAPP_E164 in `.env`. */
export function getWhatsAppNumber(): string {
  const fromEnv =
    typeof process !== "undefined"
      ? process.env.WHATSAPP_E164?.trim() ||
        process.env.NEXT_PUBLIC_WHATSAPP_E164?.trim()
      : undefined;
  return fromEnv || "573052482799";
}

/** @deprecated Prefer getWhatsAppNumber() so env overrides apply. */
export const WHATSAPP_NUMBER = "573052482799";

type WhatsAppContext =
  | { type: "header" }
  | { type: "pdp"; productName: string; price: number; city?: string }
  | { type: "advisor"; scenario: string; productNames?: string[] }
  | {
      type: "inspector-handoff";
      reasonLabel: string;
      summary: string;
      productNames?: string[];
    }
  | {
      type: "pc-build";
      scenario: string;
      productNames: string[];
      total: number;
    }
  | {
      type: "cart";
      items?: { name: string; qty: number; price: number }[];
      order?: {
        id: string;
        payment: "cod" | "wompi";
        firstName: string;
        lastName: string;
        dial: string;
        phone: string;
        email: string;
        country: string;
        region: string;
        city: string;
        address: string;
        address2?: string;
        notes?: string;
      };
    }
  | { type: "404" }
  | { type: "compare-filters"; filters: string };

function formatCOP(value: number) {
  return value.toLocaleString("es-CO", {
    style: "currency",
    currency: "COP",
    maximumFractionDigits: 0,
  });
}

export function buildWhatsAppUrl(context: WhatsAppContext): string {
  let message = "";

  switch (context.type) {
    case "header":
      message = "Hola, quiero orientación para elegir equipo. Vengo desde la web.";
      break;
    case "pdp":
      message = `Hola, me interesa el ${context.productName} (${formatCOP(context.price)}).${
        context.city ? ` Estoy en ${context.city}.` : ""
      } ¿Stock y envío?`;
      break;
    case "advisor":
      message = `Hola, hablé con el Inspector en la web. Escenario: ${context.scenario}.${
        context.productNames?.length ? ` Productos vistos: ${context.productNames.join(", ")}.` : ""
      }`;
      break;
    case "inspector-handoff": {
      const products = context.productNames?.length
        ? `\nProductos vistos: ${context.productNames.slice(0, 5).join(", ")}.`
        : "";
      message = [
        "Hola, el Inspector de la web me pasó con ustedes.",
        `Motivo: ${context.reasonLabel}.`,
        "",
        `Resumen: ${context.summary.slice(0, 500)}`,
        products,
      ]
        .filter(Boolean)
        .join("\n");
      break;
    }
    case "pc-build": {
      const list = context.productNames.map((n) => `• ${n}`).join("\n");
      message = `Hola, armé un kit en el constructor de la web (${context.scenario}).\n${list}\n\nSubtotal componentes: ${formatCOP(context.total)}.\nNecesito CPU + gabinete + cooler. ¿Me arman la cotización completa?`;
      break;
    }
    case "cart":
      if (context.items?.length) {
        const list = context.items
          .map(
            (item) =>
              `• ${item.qty}× ${item.name} (${formatCOP(item.price)})`
          )
          .join("\n");
        const total = context.items.reduce((s, i) => s + i.price * i.qty, 0);
        const o = context.order;
        if (o) {
          const pay = o.payment === "cod" ? "Contraentrega" : "Wompi";
          const addr = [o.address, o.address2].filter(Boolean).join(", ");
          message = [
            `Pedido ${o.id} — ${pay}`,
            list,
            `Total: ${formatCOP(total)}`,
            "",
            `${o.firstName} ${o.lastName}`,
            `${o.dial} ${o.phone} · ${o.email}`,
            `${o.city}, ${o.region} (${o.country})`,
            addr,
            o.notes ? `Notas: ${o.notes}` : "",
          ]
            .filter(Boolean)
            .join("\n");
        } else {
          message = `Hola, quiero confirmar este pedido desde la web:\n${list}\n\nSubtotal: ${formatCOP(total)}. ¿Coordinamos entrega?`;
        }
      } else {
        message = "Hola, quiero confirmar un pedido desde la web. ¿Me ayudan con la entrega?";
      }
      break;
    case "404":
      message = "Hola, no encontré lo que buscaba en la web. ¿Me ayudás a ubicarlo?";
      break;
    case "compare-filters":
      message = `Hola, no encontré nada con este filtro: ${context.filters}. ¿Me ayudás a buscar algo similar?`;
      break;
  }

  return `https://wa.me/${getWhatsAppNumber()}?text=${encodeURIComponent(message)}`;
}
