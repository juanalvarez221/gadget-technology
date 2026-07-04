// Número real: reemplazar por el vigente confirmado en gadgettechnology.com.co si difiere.
export const WHATSAPP_NUMBER = "573052482799";

type WhatsAppContext =
  | { type: "header" }
  | { type: "pdp"; productName: string; price: number; city?: string }
  | { type: "advisor"; scenario: string; productNames?: string[] }
  | { type: "cart" }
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
      message = `Hola, hablé con Gadget en la web. Escenario: ${context.scenario}.${
        context.productNames?.length ? ` Productos vistos: ${context.productNames.join(", ")}.` : ""
      }`;
      break;
    case "cart":
      message = "Hola, ya sé qué necesito. ¿Armamos el pedido por acá?";
      break;
    case "404":
      message = "Hola, no encontré lo que buscaba en la web. ¿Me ayudás a ubicarlo?";
      break;
    case "compare-filters":
      message = `Hola, no encontré nada con este filtro: ${context.filters}. ¿Me ayudás a buscar algo similar?`;
      break;
  }

  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`;
}
