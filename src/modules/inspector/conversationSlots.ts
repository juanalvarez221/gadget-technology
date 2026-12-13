/**
 * Slots de conversación del Inspector.
 * Retienen categoría, presupuesto declinado y correcciones del cliente
 * sin depender solo del último mensaje ni de first-match sobre el blob.
 */
import { extractBudget } from "@/lib/inspectorBudget";
import { detectCategoryHint } from "@/modules/inspector/discovery";
import {
  isProductSpecQuestion,
  isShortRecommendationRejection,
  lastProductIdsConflictWithFocus,
  resolveFocusedProduct,
} from "@/modules/inspector/focusedProduct";

export interface ConversationSlots {
  /** Categoría anclada del hilo (no se pierde por un mensaje de presupuesto). */
  lockedCategory: string | null;
  /** El cliente dijo que no tiene tope / no lo definió / no importa. */
  budgetDeclined: boolean;
  /** Hay cifra COP en el hilo. */
  hasBudget: boolean;
  /** El último mensaje corrige una recomendación off-topic. */
  isCorrection: boolean;
  /** Invalidar anclas de productos del turno anterior. */
  clearProductAnchors: boolean;
  /** Pulgadas pedidas (ej. 34). */
  preferredScreenInches: number | null;
  /** ultrawide / panorámico / curvo. */
  panelHints: string[];
  /** SKU que el hilo está discutiendo (ficha, no búsqueda nueva). */
  focusedProductSlug: string | null;
  /** Pregunta de spec / certificación / upgrade sobre el SKU anclado. */
  isSpecQuestion: boolean;
}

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

/** Frases que declinan un tope numérico sin cerrar la compra. */
export function detectBudgetDeclined(text: string): boolean {
  const t = normalize(text);
  return includesAny(t, [
    "no he definido presupuesto",
    "no tengo presupuesto",
    "sin presupuesto",
    "no defini presupuesto",
    "no defini el presupuesto",
    "presupuesto no definido",
    "no se el presupuesto",
    "no se presupuesto",
    "no se cuanto",
    "no se cuánto",
    "no se cuanto gastar",
    "no tengo tope",
    "sin tope",
    "no importa el precio",
    "el precio no importa",
    "no importa cuanto",
    "no importa el presupuesto",
    "despues vemos presupuesto",
    "despues vemos el presupuesto",
    "mostrame igual",
    "mostrame opciones",
    "pasame opciones",
    "tirame opciones",
    "ver opciones",
    "dame opciones",
    "lo mas barato",
    "lo más barato",
    "la mas barata",
    "la más barata",
  ]);
}

const CATEGORY_NEEDLES: Array<{ slug: string; needles: string[] }> = [
  {
    slug: "accesorios",
    needles: [
      "bateria de",
      "bateria para",
      "baterias",
      "cargador de",
      "cargador para",
      "cargador",
    ],
  },
  {
    slug: "monitores",
    needles: ["monitor", "monitores", "pantalla panoram", "ultrawide", "ultra wide"],
  },
  {
    slug: "portatiles",
    needles: [
      "portatil",
      "laptop",
      "notebook",
      "computador",
      "computadora",
      "vivobook",
      "zenbook",
      "thinkpad",
      "ideapad",
      "macbook",
      "inspiron",
      "latitude",
    ],
  },
  {
    slug: "tablets",
    needles: ["tablet", "ipad", "galaxy tab"],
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
    needles: ["impresora", "termica", "ticket"],
  },
  {
    slug: "componentes",
    needles: [
      "tarjeta de video",
      "tarjeta grafica",
      "motherboard",
      "placa madre",
      "fuente de poder",
      "componente",
    ],
  },
];

/**
 * Quita menciones negadas ("no pedí ram", "no solicité cpu") para no
 * sesgar la categoría hacia componentes por la corrección misma.
 */
export function stripNegatedProductMentions(text: string): string {
  return text
    .replace(
      /\b(?:no\s+(?:te\s+)?(?:pedi|solicite|busco|quiero|necesito)|no\s+es|si\s+no)\s+[^.,!?\n]{0,40}?\b(?:ram|cpu|procesador|memoria|disco|ssd|gpu|portatil|laptop)\b[^.,!?\n]{0,20}/gi,
      " "
    )
    .replace(
      /\b(?:ram|cpu|procesador|memoria)\b(?=[^.,!?\n]{0,40}\b(?:monitor|pantalla|mouse|webcam|audifono)\b)/gi,
      " "
    );
}

export function detectCorrection(latestUserText: string): {
  isCorrection: boolean;
  correctedCategory: string | null;
} {
  const t = normalize(latestUserText);
  const correctionCue = includesAny(t, [
    "no te solicite",
    "no te pedi",
    "no pedi",
    "no solicite",
    "no pedí",
    "no solicité",
    "no es lo que",
    "no era eso",
    "te equivo",
    "estas equivoc",
    "estas recomendando mal",
    "pero no te",
    "si no un ",
    "si no una ",
    "yo pedi",
    "yo pedí",
    "yo solicite",
    "yo solicité",
    "te dije que",
    "ya te dije",
    "corrijo",
    "me referia",
    "me refería",
  ]);

  if (!correctionCue) {
    return { isCorrection: false, correctedCategory: null };
  }

  const cleaned = stripNegatedProductMentions(latestUserText);
  const fromClean = detectCategoryFromText(cleaned);
  const fromRaw = detectCategoryFromText(latestUserText);
  return {
    isCorrection: true,
    correctedCategory: fromClean ?? fromRaw,
  };
}

function detectCategoryFromText(text: string): string | null {
  const t = normalize(text);
  for (const row of CATEGORY_NEEDLES) {
    if (includesAny(t, row.needles)) return row.slug;
  }
  // Upgrade de RAM/SSD sobre un portátil no es categoría componentes.
  if (isProductSpecQuestion(text)) return null;
  // Fallback al detector de discovery (sin “ram” suelta si viene de corrección).
  return detectCategoryHint(stripNegatedProductMentions(text));
}

/**
 * Última categoría explícita del hilo (recorre turnos de usuario).
 * Las correcciones del último mensaje ganan.
 */
export function resolveLockedCategory(
  conversationBlob: string,
  latestUserText?: string
): string | null {
  const latest = (latestUserText ?? "").trim();
  if (latest) {
    const correction = detectCorrection(latest);
    if (correction.correctedCategory) return correction.correctedCategory;
    const fromLatest = detectCategoryFromText(latest);
    // Spec follow-up (RAM, certificación) no pisa la categoría del hilo.
    if (fromLatest && !isProductSpecQuestion(latest)) return fromLatest;
  }

  const turns = conversationBlob
    .split(/\n+/)
    .map((s) => s.trim())
    .filter(Boolean);
  for (let i = turns.length - 1; i >= 0; i--) {
    const cat = detectCategoryFromText(turns[i]!);
    if (cat) return cat;
  }

  return detectCategoryFromText(conversationBlob);
}

function extractScreenInches(text: string): number | null {
  const t = normalize(text);
  const m =
    t.match(/\b(\d{2})\s*(?:pulgadas|"|''|”)?\b/) ??
    t.match(/\b(\d{2})\s*["”]/);
  if (!m?.[1]) return null;
  const n = Number(m[1]);
  if (n >= 13 && n <= 49) return n;
  return null;
}

function extractPanelHints(text: string): string[] {
  const t = normalize(text);
  const hints: string[] = [];
  if (includesAny(t, ["panoramic", "panoramico", "ultrawide", "ultra wide", "ultra-wide"])) {
    hints.push("ultrawide");
  }
  if (includesAny(t, ["curvo", "curved"])) hints.push("curved");
  if (includesAny(t, ["ips"])) hints.push("ips");
  if (includesAny(t, ["4k", "uhd"])) hints.push("4k");
  if (includesAny(t, ["144hz", "165hz", "180hz", "240hz"])) hints.push("high_refresh");
  return hints;
}

/** Infere slots estables del hilo para discovery, tools, policy y motor local. */
export function inferConversationSlots(
  conversationBlob: string,
  latestUserText?: string,
  options?: { lastProductIds?: string[] }
): ConversationSlots {
  const blob = conversationBlob.trim();
  const latest = (latestUserText ?? "").trim();
  const correction = latest
    ? detectCorrection(latest)
    : { isCorrection: false, correctedCategory: null };

  const focused = resolveFocusedProduct({
    latestUserText: latest,
    conversationBlob: blob || latest,
    lastProductIds: options?.lastProductIds,
  });

  const lockedFromText =
    correction.correctedCategory ??
    resolveLockedCategory(blob, latest || undefined);

  const lockedCategory = lockedFromText ?? focused?.category ?? null;

  const rejectedLastRecs =
    Boolean(latest) && isShortRecommendationRejection(latest);
  const staleAnchors = lastProductIdsConflictWithFocus(
    options?.lastProductIds,
    focused
  );

  const budgetDeclined =
    detectBudgetDeclined(blob) || (latest ? detectBudgetDeclined(latest) : false);

  return {
    lockedCategory,
    budgetDeclined,
    hasBudget: extractBudget(blob) != null,
    isCorrection: correction.isCorrection || (rejectedLastRecs && staleAnchors),
    clearProductAnchors:
      correction.isCorrection || rejectedLastRecs || staleAnchors,
    preferredScreenInches: extractScreenInches(blob) ?? extractScreenInches(latest),
    panelHints: [
      ...new Set([...extractPanelHints(blob), ...extractPanelHints(latest)]),
    ],
    focusedProductSlug: focused?.slug ?? null,
    isSpecQuestion: latest ? isProductSpecQuestion(latest) : false,
  };
}

/** Texto corto para el prompt / logs. */
export function formatSlotsForPrompt(slots: ConversationSlots): string {
  const flags = [
    `categoria_anclada=${slots.lockedCategory ?? "ninguna"}`,
    `sku_anclado=${slots.focusedProductSlug ?? "ninguno"}`,
    `pregunta_de_ficha=${slots.isSpecQuestion ? "sí" : "no"}`,
    `presupuesto=${slots.hasBudget ? "sí" : slots.budgetDeclined ? "declinado" : "pendiente"}`,
    `correccion=${slots.isCorrection ? "sí" : "no"}`,
    slots.preferredScreenInches != null
      ? `pulgadas=${slots.preferredScreenInches}`
      : null,
    slots.panelHints.length > 0 ? `panel=${slots.panelHints.join("+")}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return `SLOTS DEL HILO: ${flags}`;
}
