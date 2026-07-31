export const SITE_NAME = "Gadget Technology";

/** El Inspector: asesor experto de la tienda (persona de marca) */
export const AGENT_NAME = "El Inspector";
export const AGENT_ROLE = "Asesor tecnológico de Gadget Technology";

export const SITE_TAGLINE = "Tecnología con asesoría experta.";
export const LAB_NAME = "Gadget Technology";
export const LAB_TAGLINE = "Compra el equipo correcto, no el más caro.";

/** Invitaciones para hablar con el asesor (úsalas de forma intercambiable) */
export const AGENT_INVITES = {
  short: "Asesoría del Inspector",
  chat: "Hablar con el Inspector",
  ask: "Consultar al Inspector",
  advise: "Dejarse asesorar por el Inspector",
} as const;

export const AGENT_CTA = "Hablar con el Inspector";

export const SEARCH_PLACEHOLDER = "Buscar portátil, tablet, reacondicionado…";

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
 * Reacondicionados = computadores de 2da en muy buen estado (revisados).
 */
export const STORE_LINES = {
  newGear: "Equipos y periféricos nuevos",
  refurbished:
    "Computadores reacondicionados / de segunda en muy buen estado",
  tablets: "Tablets para estudio, trabajo y multimedia",
} as const;
