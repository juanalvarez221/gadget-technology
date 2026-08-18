/**
 * Discovery consultivo del Inspector.
 * Decide si ya hay suficiente contexto (necesidad / porqué / presupuesto)
 * para abrir el catálogo, o si el turno debe seguir en conversación.
 */
import { extractBudget } from "@/lib/inspectorBudget";

export type DiscoveryPhase = "discover" | "budget" | "recommend";

export interface DiscoveryAssessment {
  phase: DiscoveryPhase;
  /** Uso / trabajo a resolver (estudio, gaming, edición, etc.). */
  hasNeed: boolean;
  /** Contexto o motivación (U, trabajo, cambio de equipo, negocio…). */
  hasWhy: boolean;
  hasBudget: boolean;
  hasCategory: boolean;
  /** Categorías de alta consideración: no tirar SKUs sin contexto. */
  highConsideration: boolean;
  /** Si false, el orquestador no debe inyectar ni devolver productIds. */
  allowProducts: boolean;
  /** Motivo corto para el bloque de herramientas / logs. */
  reason: string;
}

const HIGH_CONSIDERATION = new Set([
  "portatiles",
  "tablets",
  "monitores",
  "componentes",
]);

const CATEGORY_HINTS: Array<{ slug: string; needles: string[] }> = [
  {
    slug: "accesorios",
    needles: [
      "bateria de",
      "bateria para",
      "baterias",
      "cargador de portatil",
      "cargador para",
    ],
  },
  {
    slug: "portatiles",
    needles: [
      "portatil",
      "laptop",
      "notebook",
      "computador",
      "computadora",
      "pc portatil",
    ],
  },
  {
    slug: "tablets",
    needles: ["tablet", "ipad", "tab "],
  },
  {
    slug: "monitores",
    needles: ["monitor", "pantalla", "display"],
  },
  {
    slug: "componentes",
    needles: [
      "gpu",
      "tarjeta de video",
      "tarjeta grafica",
      "fuente",
      "ram",
      "ssd",
      "nvme",
      "placa",
      "motherboard",
      "componente",
    ],
  },
  {
    slug: "webcams",
    needles: ["webcam", "camara web", "cámara web"],
  },
  {
    slug: "audio",
    needles: ["audifono", "auricular", "headset", "diadema", "microfono"],
  },
  {
    slug: "mouses",
    needles: ["mouse", "raton"],
  },
  {
    slug: "impresion",
    needles: ["impresora", "termica", "pos", "ticket"],
  },
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

export function detectCategoryHint(text: string): string | null {
  const t = normalize(text);
  for (const row of CATEGORY_HINTS) {
    if (includesAny(t, row.needles)) return row.slug;
  }
  return null;
}

/** Señales de uso / trabajo a resolver (el “para qué”). */
export function hasNeedSignal(text: string): boolean {
  const t = normalize(text);
  return includesAny(t, [
    "para ",
    "estudio",
    "estudiar",
    "universidad",
    "colegio",
    "clases",
    "trabajo",
    "trabajar",
    "oficina",
    "home office",
    "gaming",
    "gamer",
    "jugar",
    "juegos",
    "diseno",
    "diseño",
    "edicion",
    "edición",
    "editar",
    "premiere",
    "photoshop",
    "illustrator",
    "figma",
    "autocad",
    "blender",
    "programar",
    "desarroll",
    "codigo",
    "excel",
    "word",
    "zoom",
    "reuniones",
    "streaming",
    "negocio",
    "tienda",
    "comercio",
    "factur",
    "local",
    "mostrador",
    "punto de venta",
    "oficina",
    "ofimatica",
    "ofimática",
    "valorant",
    "fortnite",
    "minecraft",
    "render",
    "video",
    "foto",
    "notas",
    "apuntes",
    "lectura",
  ]);
}

/** Señales de motivación / contexto (el “por qué” implícito). */
export function hasWhySignal(text: string): boolean {
  const t = normalize(text);
  return includesAny(t, [
    "porque",
    "por que",
    "necesito",
    "me hace falta",
    "se me daño",
    "se me rompio",
    "cambiar",
    "reemplazar",
    "upgrade",
    "actualizar",
    "regalo",
    "para mi hijo",
    "para mi hija",
    "para la u",
    "para la universidad",
    "para el trabajo",
    "para mi negocio",
    "viaje",
    "viajo",
    "movil",
    "movilidad",
    "llevo",
    "cargo",
    "puesto fijo",
    "escritorio",
    "presupuesto corto",
    "no quiero gastar",
    "lo mas barato",
    "calidad precio",
    "durabilidad",
    "bateria",
    "ligero",
    "liviano",
    "pesado",
    "el actual",
    "el que tengo",
    "mi laptop",
    "mi computador",
  ]);
}

function wantsInventoryDump(text: string): boolean {
  const t = normalize(text);
  return includesAny(t, [
    "mostrar todos",
    "mostrame todos",
    "todas las opciones",
    "ver todo",
    "todo el catalogo",
    "listame todos",
    "pasame opciones",
    "mostrame opciones",
    "tirame opciones",
  ]);
}

function isRefiningPriorRecs(text: string, lastProductIds: string[]): boolean {
  if (lastProductIds.length === 0) return false;
  const t = normalize(text);
  return includesAny(t, [
    "compar",
    "mas barato",
    "más barato",
    "mas caro",
    "alternativa",
    "otra opcion",
    "otra opción",
    "ese",
    "esa",
    "el primero",
    "el segundo",
    "diferencia",
    "entre",
    "complement",
    "combo",
    "va bien con",
  ]);
}

/**
 * Evalúa el hilo (textos de usuario recientes) y decide la fase.
 */
export function assessDiscovery(
  conversationBlob: string,
  options: {
    lastProductIds?: string[];
    /** Forzar apertura de catálogo (p. ej. slug explícito ya resuelto). */
    forceProducts?: boolean;
  } = {}
): DiscoveryAssessment {
  const blob = conversationBlob.trim();
  const lastProductIds = options.lastProductIds ?? [];
  const category = detectCategoryHint(blob);
  const hasNeed = hasNeedSignal(blob);
  const hasWhy = hasWhySignal(blob);
  const hasBudget = extractBudget(blob) != null;
  const highConsideration = category ? HIGH_CONSIDERATION.has(category) : true;

  if (options.forceProducts || wantsInventoryDump(blob)) {
    return {
      phase: "recommend",
      hasNeed,
      hasWhy,
      hasBudget,
      hasCategory: Boolean(category),
      highConsideration,
      allowProducts: true,
      reason: "usuario pidió ver opciones / forzado",
    };
  }

  if (isRefiningPriorRecs(blob, lastProductIds)) {
    return {
      phase: "recommend",
      hasNeed: true,
      hasWhy,
      hasBudget,
      hasCategory: Boolean(category),
      highConsideration,
      allowProducts: true,
      reason: "refinando recomendaciones previas",
    };
  }

  // Sin categoría clara y solo presupuesto → no inventar SKUs a ciegas
  if (!category && hasBudget && !hasNeed) {
    return {
      phase: "discover",
      hasNeed,
      hasWhy,
      hasBudget,
      hasCategory: false,
      highConsideration: true,
      allowProducts: false,
      reason: "hay presupuesto pero falta el uso",
    };
  }

  if (!hasNeed) {
    return {
      phase: "discover",
      hasNeed: false,
      hasWhy,
      hasBudget,
      hasCategory: Boolean(category),
      highConsideration,
      allowProducts: false,
      reason: "falta entender el uso real",
    };
  }

  // Alta consideración: presupuesto antes de mostrar (salvo que ya pidan ver opciones)
  if (highConsideration && !hasBudget) {
    return {
      phase: "budget",
      hasNeed: true,
      hasWhy,
      hasBudget: false,
      hasCategory: Boolean(category),
      highConsideration: true,
      allowProducts: false,
      reason: "uso claro; falta tope en COP",
    };
  }

  // Periféricos / POS: con uso alcanza; presupuesto es bonus
  return {
    phase: "recommend",
    hasNeed: true,
    hasWhy,
    hasBudget,
    hasCategory: Boolean(category),
    highConsideration,
    allowProducts: true,
    reason: hasBudget
      ? "uso + presupuesto listos"
      : "uso claro en categoría de baja fricción",
  };
}

/** Texto corto para inyectar en el bloque de herramientas. */
export function formatDiscoveryForPrompt(assessment: DiscoveryAssessment): string {
  const flags = [
    `fase=${assessment.phase}`,
    `uso=${assessment.hasNeed ? "sí" : "no"}`,
    `contexto=${assessment.hasWhy ? "sí" : "no"}`,
    `presupuesto=${assessment.hasBudget ? "sí" : "no"}`,
    `categoria=${assessment.hasCategory ? "sí" : "no"}`,
    `permitir_productos=${assessment.allowProducts ? "sí" : "no"}`,
  ].join(" · ");
  return `ESTADO DE DISCOVERY: ${flags}\nMotivo: ${assessment.reason}.`;
}
