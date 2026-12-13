export const SITE_NAME = "Gadget Technology";

/** El Inspector: asesor experto de la tienda (persona de marca) */
export const AGENT_NAME = "El Inspector";
export const AGENT_ROLE = "asesor técnico senior de Gadget Technology";
export const SITE_TAGLINE = "Equipos nuevos en Medellín, con asesoría del Inspector.";
export const LAB_NAME = "Gadget Technology";
export const LAB_TAGLINE = "El equipo correcto para tu caso, no el más caro.";

/** Invitaciones para hablar con el asesor (úsalas de forma intercambiable) */
export const AGENT_INVITES = {
  short: "Asesoría del Inspector",
  chat: "Hablar con el Inspector",
  ask: "Consultar al Inspector",
  advise: "Dejarse asesorar por el Inspector",
} as const;

export const AGENT_CTA = "Hablar con el Inspector";

export const SEARCH_PLACEHOLDER = "Buscar portátil, tablet, monitor…";

export { WHATSAPP_NUMBER } from "@/lib/whatsapp";

/** Garantías reales de la tienda (no roadmap) */
export const STORE_PROMISES = {
  shipping: "Envíos a todo el país",
  warranty: "Garantía en todos los productos",
  payments: "Pagos seguros",
  support: "Asesoría experta con el Inspector",
} as const;

/**
 * Líneas de negocio que el catálogo, la IA y el admin deben conocer.
 * Reacondicionados quedan pausados en vitrina (`SELL_REFURBISHED=false`).
 */
export const STORE_LINES = {
  newGear: "Equipos y periféricos nuevos",
  refurbished:
    "Equipos reacondicionados / de segunda (línea pausada de momento)",
  tablets: "Tablets para estudio, trabajo y multimedia",
} as const;
