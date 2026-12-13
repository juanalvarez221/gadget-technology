/**
 * Discovery consultivo del Inspector.
 * Decide si ya hay suficiente contexto (necesidad / porqué / presupuesto)
 * para abrir el catálogo, o si el turno debe seguir en conversación.
 */
import {
  inferConversationSlots,
  type ConversationSlots,
} from "@/modules/inspector/conversationSlots";
import {
  isCatalogGroundedFollowUp,
  resolveMentionedProducts,
} from "@/modules/inspector/focusedProduct";
import {
  isSpecificAssortmentQuery,
  requestedSpareKind,
} from "@/lib/inspectorCatalogFit";

export type DiscoveryPhase = "discover" | "budget" | "recommend" | "product_qa";

export interface DiscoveryAssessment {
  phase: DiscoveryPhase;
  /** Uso / trabajo a resolver (estudio, gaming, edición, etc.). */
  hasNeed: boolean;
  /** Contexto o motivación (U, trabajo, cambio de equipo, negocio…). */
  hasWhy: boolean;
  hasBudget: boolean;
  /** Cliente declinó tope numérico; se recomienda con rangos típicos. */
  budgetDeclined: boolean;
  hasCategory: boolean;
  /** Categoría anclada del hilo (correcciones / última mención explícita). */
  lockedCategory: string | null;
  /** Categorías de alta consideración: no tirar SKUs sin contexto. */
  highConsideration: boolean;
  /** Si false, el orquestador no debe inyectar ni devolver productIds. */
  allowProducts: boolean;
  /** Invalidar lastProductIds del turno anterior (corrección). */
  clearProductAnchors: boolean;
  /** SKU que el hilo está discutiendo. */
  focusedProductSlug: string | null;
  /** Motivo corto para el bloque de herramientas / logs. */
  reason: string;
  slots: ConversationSlots;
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
      "cargador de",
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
      "vivobook",
      "zenbook",
      "thinkpad",
      "ideapad",
      "macbook",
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
      "fuente de poder",
      "memoria ram",
      "modulo ram",
      "modulos ram",
      "ssd",
      "nvme",
      "placa madre",
      "motherboard",
      "componente",
      "componentes",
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
  const needles = [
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
    "programacion",
    "programación",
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
  ];
  // “cargador para monitor” no es un caso de uso (gaming/oficina).
  if (!requestedSpareKind(t)) {
    needles.unshift("para ");
  }
  return includesAny(t, needles);
}

/** Señales de motivación / contexto (el “por qué” implícito). */
export function hasWhySignal(text: string): boolean {
  const t = normalize(text);
  const listed = includesAny(t, [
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
  // “cargo” como verbo (llevo el equipo), no el prefijo de “cargador”.
  return listed || /(^|[^a-z])cargo([^a-z]|$)/.test(t);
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
  if (isCatalogGroundedFollowUp(text)) return false;
  const t = normalize(text);
  return includesAny(t, [
    "compar",
    "mas barato",
    "más barato",
    "mas caro",
    "alternativa",
    "otra opcion",
    "otra opción",
    "el primero",
    "el segundo",
    "diferencia entre",
    "diferencias entre",
    "complement",
    "combo",
    "va bien con",
  ]);
}

function withSlots(
  partial: Omit<
    DiscoveryAssessment,
    | "slots"
    | "lockedCategory"
    | "budgetDeclined"
    | "clearProductAnchors"
    | "focusedProductSlug"
  > &
    Partial<
      Pick<
        DiscoveryAssessment,
        | "budgetDeclined"
        | "clearProductAnchors"
        | "lockedCategory"
        | "focusedProductSlug"
      >
    >,
  slots: ConversationSlots
): DiscoveryAssessment {
  return {
    ...partial,
    budgetDeclined: partial.budgetDeclined ?? slots.budgetDeclined,
    lockedCategory: partial.lockedCategory ?? slots.lockedCategory,
    clearProductAnchors:
      partial.clearProductAnchors ?? slots.clearProductAnchors,
    focusedProductSlug:
      partial.focusedProductSlug ?? slots.focusedProductSlug,
    slots,
  };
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
    /** Último mensaje del usuario (correcciones / declinación de presupuesto). */
    latestUserText?: string;
  } = {}
): DiscoveryAssessment {
  const blob = conversationBlob.trim();
  const lastProductIds = options.lastProductIds ?? [];
  const latest = options.latestUserText?.trim() || undefined;
  const slots = inferConversationSlots(blob, latest, { lastProductIds });
  const category =
    slots.lockedCategory ?? detectCategoryHint(blob);
  const namedNow = latest
    ? resolveMentionedProducts(latest, { limit: 1 })
    : [];
  const focusedSlug = slots.focusedProductSlug;
  const productQa =
    Boolean(focusedSlug) &&
    (slots.isSpecQuestion ||
      (latest ? isCatalogGroundedFollowUp(latest) : false) ||
      namedNow.length === 1);
  const hasNeed = hasNeedSignal(blob) || slots.isCorrection || productQa;
  const hasWhy = hasWhySignal(blob) || productQa;
  const hasBudget = slots.hasBudget;
  const budgetDeclined = slots.budgetDeclined;
  const highConsideration = category ? HIGH_CONSIDERATION.has(category) : true;

  if (options.forceProducts || wantsInventoryDump(blob)) {
    return withSlots(
      {
        phase: "recommend",
        hasNeed,
        hasWhy,
        hasBudget,
        hasCategory: Boolean(category),
        highConsideration,
        allowProducts: true,
        reason: "usuario pidió ver opciones / forzado",
      },
      slots
    );
  }

  const spareFocus = (latest ?? blob).trim();
  const spareAsk =
    requestedSpareKind(spareFocus) != null ||
    isSpecificAssortmentQuery(spareFocus);
  if (spareAsk) {
    return withSlots(
      {
        phase: "recommend",
        hasNeed: true,
        hasWhy: true,
        hasBudget,
        hasCategory: Boolean(category),
        highConsideration: false,
        allowProducts: true,
        reason: "recambio concreto: equivalente o decir que no está",
      },
      slots
    );
  }

  if (productQa && focusedSlug) {
    return withSlots(
      {
        phase: "product_qa",
        hasNeed: true,
        hasWhy: true,
        hasBudget,
        hasCategory: Boolean(category),
        highConsideration,
        allowProducts: true,
        reason: slots.isSpecQuestion
          ? "pregunta de ficha sobre el SKU anclado"
          : "el cliente nombró un producto concreto del catálogo",
      },
      slots
    );
  }

  // Corrección del cliente: reabrir catálogo en la categoría correcta.
  if (slots.isCorrection && category) {
    return withSlots(
      {
        phase: "recommend",
        hasNeed: true,
        hasWhy,
        hasBudget,
        hasCategory: true,
        highConsideration,
        allowProducts: true,
        clearProductAnchors: true,
        reason: "cliente corrigió el rumbo; anclar a su categoría",
      },
      slots
    );
  }

  if (isRefiningPriorRecs(blob, lastProductIds) && !slots.clearProductAnchors) {
    return withSlots(
      {
        phase: "recommend",
        hasNeed: true,
        hasWhy,
        hasBudget,
        hasCategory: Boolean(category),
        highConsideration,
        allowProducts: true,
        reason: "refinando recomendaciones previas",
      },
      slots
    );
  }

  // Sin categoría clara y solo presupuesto → no inventar SKUs a ciegas
  if (!category && hasBudget && !hasNeed) {
    return withSlots(
      {
        phase: "discover",
        hasNeed,
        hasWhy,
        hasBudget,
        hasCategory: false,
        highConsideration: true,
        allowProducts: false,
        reason: "hay presupuesto pero falta el uso",
      },
      slots
    );
  }

  if (!hasNeed) {
    return withSlots(
      {
        phase: "discover",
        hasNeed: false,
        hasWhy,
        hasBudget,
        hasCategory: Boolean(category),
        highConsideration,
        allowProducts: false,
        reason: "falta entender el uso real",
      },
      slots
    );
  }

  // Alta consideración: si declinó tope, recomendar con rangos típicos (una sola vez se pidió).
  if (highConsideration && !hasBudget && budgetDeclined) {
    return withSlots(
      {
        phase: "recommend",
        hasNeed: true,
        hasWhy,
        hasBudget: false,
        budgetDeclined: true,
        hasCategory: Boolean(category),
        highConsideration: true,
        allowProducts: true,
        reason: "uso claro; presupuesto declinado → rangos típicos de la categoría",
      },
      slots
    );
  }

  // Alta consideración: presupuesto antes de mostrar (salvo que ya pidan ver opciones)
  if (highConsideration && !hasBudget) {
    return withSlots(
      {
        phase: "budget",
        hasNeed: true,
        hasWhy,
        hasBudget: false,
        hasCategory: Boolean(category),
        highConsideration: true,
        allowProducts: false,
        reason: "uso claro; falta tope en COP",
      },
      slots
    );
  }

  // Periféricos / POS: con uso alcanza; presupuesto es bonus
  return withSlots(
    {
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
    },
    slots
  );
}

/** Texto corto para inyectar en el bloque de herramientas. */
export function formatDiscoveryForPrompt(assessment: DiscoveryAssessment): string {
  const flags = [
    `fase=${assessment.phase}`,
    `uso=${assessment.hasNeed ? "sí" : "no"}`,
    `contexto=${assessment.hasWhy ? "sí" : "no"}`,
    `presupuesto=${
      assessment.hasBudget
        ? "sí"
        : assessment.budgetDeclined
          ? "declinado"
          : "no"
    }`,
    `categoria=${assessment.lockedCategory ?? (assessment.hasCategory ? "sí" : "no")}`,
    `sku=${assessment.focusedProductSlug ?? "ninguno"}`,
    `permitir_productos=${assessment.allowProducts ? "sí" : "no"}`,
    assessment.clearProductAnchors ? "anclas=limpiar" : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return `ESTADO DE DISCOVERY: ${flags}\nMotivo: ${assessment.reason}.`;
}
