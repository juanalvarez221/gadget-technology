export const SITE_NAME = "Gadget Technology";

/** Gadget: asesor experto de la tienda (persona de marca) */
export const AGENT_NAME = "Gadget";
export const AGENT_ROLE = "Tu asesor tecnológico experto";

export const SITE_TAGLINE = "Tecnología con asesoría experta.";
export const LAB_NAME = "Gadget Technology";
export const LAB_TAGLINE = "Compra el equipo correcto, no el más caro.";

/** Invitaciones para hablar con el asesor (úsalas de forma intercambiable) */
export const AGENT_INVITES = {
  short: "Asesórate con Gadget",
  chat: "Chatea con Gadget",
  ask: "Pregúntale a Gadget",
} as const;

export const NAV_LINKS = [
  { href: "/catalog", label: "Catálogo" },
  { href: "/compare", label: "Comparar" },
  { href: "/advisor", label: "Orientación", highlight: true },
  { href: "#", label: "Soluciones" },
] as const;

export const AGENT_CTA = "Hablar con Gadget";

export const SEARCH_PLACEHOLDER = "Buscar portátil, monitor, accesorio…";

export const WHATSAPP_NUMBER = "573001234567";
export const WHATSAPP_BASE_URL = `https://wa.me/${WHATSAPP_NUMBER}`;

/** Garantías reales de la tienda (no roadmap) */
export const STORE_PROMISES = {
  shipping: "Envíos a todo el país",
  warranty: "Garantía en todos los productos",
  payments: "Pagos seguros",
  support: "Asesoría experta con Gadget",
} as const;
