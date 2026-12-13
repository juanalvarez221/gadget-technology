/**
 * Motor local del Inspector (fallback cuando OpenAI no está disponible).
 * La ruta primaria es `/api/inspector/chat` (orchestrator + este motor).
 */
import { advisorScenarios } from "@/data/advisorMock";
import type { Product, UsageProfile } from "@/data/products";
import {
  getRuntimeCategories,
  getRuntimeProductBySlug as getProductBySlug,
  getRuntimeProducts,
  getRuntimeProductsByCategory as getProductsByCategory,
  getRuntimeSearchProducts as searchProducts,
} from "@/lib/catalog/runtime";
import { extractBudget, extractBudgetRange } from "@/lib/inspectorBudget";
import { getProductRecommendations } from "@/lib/productRelations";
import { getCategoryName } from "@/lib/categoryUtils";
import { isCompleteLaptop, storefrontCategoryForProduct } from "@/lib/catalog/productKind";
import {
  productsFittingQuery,
  requestedSpareKind,
  spareMatchIntro,
  specificUnavailableCopy,
} from "@/lib/inspectorCatalogFit";
import { formatMoney } from "@/lib/formatMoney";
import {
  detectStoreContactKind,
  storefrontReply,
  buildInspectorWhatsAppUrl,
} from "@/modules/inspector/contact";
import {
  buildCardAwareAdvice,
  polishAdvisorContent,
} from "@/modules/inspector/voice";
import {
  extractComplementBasePhrase,
  isProductDeicticFollowUp,
  isProductSpecQuestion,
  isShortRecommendationRejection,
  lastProductIdsConflictWithFocus,
  resolveComparePair,
  resolveFocusedProduct,
  resolveMentionedProducts,
  resolveProductPhrase,
  splitComparePhrase,
} from "@/modules/inspector/focusedProduct";

export { extractBudget, extractBudgetRange } from "@/lib/inspectorBudget";
export type { BudgetRange } from "@/lib/inspectorBudget";

export interface InspectorReply {
  content: string;
  productIds?: string[];
}

export interface InspectorContext {
  /** Últimos productos sugeridos (para “comparar”, “más barato”, etc.). */
  lastProductIds?: string[];
  /** Historial reciente de mensajes del usuario (solo texto). */
  recentUserTexts?: string[];
}

type ProductCategory = Product["category"];

export type Intent =
  | "greet"
  | "thanks"
  | "help"
  | "catalog"
  | "budget"
  | "compare"
  | "complement"
  | "product"
  | "category"
  | "setup"
  | "contact"
  | "store"
  | "fallback";

type SoftwareSignal =
  | "office_suite"
  | "browser_heavy"
  | "design_2d"
  | "video_edit"
  | "3d_cad"
  | "dev"
  | "gaming_titles"
  | "streaming";

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Une el mensaje actual con el historial reciente del usuario. */
function conversationText(text: string, ctx?: InspectorContext): string {
  const parts = [...(ctx?.recentUserTexts ?? []), text]
    .map((t) => t.trim())
    .filter(Boolean);
  return parts.join(" \n ");
}

function includesAny(haystack: string, needles: string[]): boolean {
  return needles.some((n) => haystack.includes(n));
}

/** Distancia de Levenshtein acotada; typos frecuentes (“protatil”). */
function editDistance(a: string, b: string): number {
  if (Math.abs(a.length - b.length) > 2) return 99;
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i][0] = i;
  for (let j = 0; j <= n; j++) dp[0][j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(dp[i - 1][j] + 1, dp[i][j - 1] + 1, dp[i - 1][j - 1] + cost);
    }
  }
  return dp[m][n];
}

function fuzzyIncludes(haystack: string, candidates: string[], maxDist = 1): boolean {
  if (includesAny(haystack, candidates)) return true;
  const words = haystack.split(/[^a-z0-9]+/).filter((w) => w.length >= 4);
  for (const word of words) {
    for (const c of candidates) {
      if (c.length < 4) continue;
      if (editDistance(word, c) <= maxDist) return true;
    }
  }
  return false;
}

const REFURBISHED_ALIASES = [
  "reacondicionado",
  "reacondicionados",
  "segunda",
  "2da",
  "segunda mano",
  "usado",
  "usados",
  "refurbished",
  "seminuevo",
  "seminuevos",
  "pc usado",
  "laptop usada",
  "portatil usado",
  "computador de segunda",
  "computador usado",
];

const CATEGORY_ALIASES: Record<string, string[]> = {
  accesorios: [
    "bateria de",
    "bateria para",
    "baterias",
    "cargador de",
    "cargador para",
    "repuesto",
    "repuestos",
    "funda",
    "maletin",
    "morral",
  ],
  tablets: [
    "tablet",
    "tablets",
    "tableta",
    "tabletas",
    "ipad",
    "galaxy tab",
    "tab ",
  ],
  portatiles: [
    "portatil",
    "portatiles",
    "protatil",
    "protatiles",
    "portati",
    "laptop",
    "laptops",
    "notebook",
    "notebooks",
    "computador",
    "computadora",
    "pc portatil",
  ],
  monitores: ["monitor", "monitores", "monito", "pantalla", "pantallas", "display"],
  webcams: [
    "webcam",
    "webcams",
    "camara",
    "camaras",
    "camara web",
    "camaras web",
    "camra",
    "videollamada",
  ],
  mouses: ["mouse", "mouses", "raton", "ratones"],
  audio: [
    "audifono",
    "audifonos",
    "diadema",
    "diademas",
    "headset",
    "auricular",
    "auriculares",
    "microfono",
    "audio",
    "cascos",
  ],
  impresion: ["impresora", "impresoras", "ticket", "tickets", "termica", "pos"],
  componentes: [
    "gpu",
    "gpus",
    "tarjeta de video",
    "tarjeta grafica",
    "grafica",
    "gtx",
    "rtx",
    "fuente",
    "fuentes",
    "psu",
    "componente",
    "componentes",
  ],
};

const SHOPPING_VERBS = [
  "busco",
  "buscar",
  "necesito",
  "quiero",
  "me interesa",
  "estoy buscando",
  "ando buscando",
  "tienen",
  "hay",
  "recomend",
  "asesora",
  "sugiere",
];

function detectUsage(text: string): UsageProfile | null {
  const t = normalize(text);
  if (fuzzyIncludes(t, ["gaming", "gamer", "jugar", "juego", "fps", "esports"])) return "gaming";
  if (
    fuzzyIncludes(t, [
      "negocio",
      "comercio",
      "tienda",
      "facturacion",
      "local",
      "mostrador",
      "punto de venta",
      "caja registr",
      "sexshop",
      "sex shop",
    ])
  )
    return "business";
  if (includesAny(t, [" pos ", "pos "]) || t.endsWith(" pos") || t.startsWith("pos ")) return "business";
  if (
    fuzzyIncludes(t, [
      "oficina",
      "office",
      "trabajo",
      "zoom",
      "meet",
      "reunion",
      "estudiante",
      "estudiar",
      "tareas",
      "documentos",
      "excel",
      "word",
      "powerpoint",
      "teams",
      "programar",
      "programacion",
    ])
  )
    return "office";
  if (includesAny(t, ["home office"])) return "office";
  if (
    fuzzyIncludes(t, [
      "diseno",
      "edicion",
      "crear",
      "creator",
      "contenido",
      "video",
      "foto",
      "blender",
      "adobe",
      "illustrator",
      "photoshop",
      "premiere",
      "after effects",
      "figma",
      "davinci",
      "lightroom",
      "autocad",
      "solidworks",
      "revit",
      "cinema 4d",
      "maya",
      "unreal",
      "unity",
    ])
  )
    return "creator";
  if (fuzzyIncludes(t, ["programar", "desarroll", "codigo", "visual studio", "vscode"])) return "office";
  return null;
}

/** Señales de software / tareas concretas (para asesorar portátiles con más profundidad). */
function detectSoftwareSignals(text: string): SoftwareSignal[] {
  const t = normalize(text);
  const signals: SoftwareSignal[] = [];

  if (includesAny(t, ["excel", "word", "powerpoint", "office", "google docs", "sheets", "teams", "outlook", "siigo", "aleta"]))
    signals.push("office_suite");
  if (includesAny(t, ["chrome", "navegador", "muchas pestanas", "muchas pestañas", "zoom", "meet", "whatsapp web", "whatsapp business"]))
    signals.push("browser_heavy");
  if (
    includesAny(t, [
      "illustrator",
      "photoshop",
      "figma",
      "indesign",
      "affinity",
      "corel",
      "diseno grafico",
      "diseño grafico",
    ])
  )
    signals.push("design_2d");
  if (includesAny(t, ["premiere", "after effects", "davinci", "final cut", "edicion de video", "editar video", "capcut"]))
    signals.push("video_edit");
  if (includesAny(t, ["blender", "autocad", "solidworks", "revit", "sketchup", "cinema 4d", "maya", "3d", "render"]))
    signals.push("3d_cad");
  if (includesAny(t, ["programar", "desarroll", "vscode", "visual studio", "android studio", "docker", "compilar"]))
    signals.push("dev");
  if (
    includesAny(t, [
      "fortnite",
      "valorant",
      "lol",
      "league of legends",
      "gta",
      "minecraft",
      "warzone",
      "cs2",
      "counter strike",
      "roblox",
      "fifa",
      "fc 2",
    ])
  )
    signals.push("gaming_titles");
  if (includesAny(t, ["stream", "streaming", "obs", "twitch", "kick"])) signals.push("streaming");

  return signals;
}

function hasLaptopPreferenceSignal(text: string): boolean {
  if (detectUsage(text)) return true;
  if (detectSoftwareSignals(text).length > 0) return true;
  return includesAny(normalize(text), [
    "horas",
    "movil",
    "movilidad",
    "viaje",
    "viajo",
    "escritorio",
    "puesto fijo",
    "bateria",
    "ram ",
    "16gb",
    "32gb",
    "dedicada",
  ]);
}

function detectBudgetDeclinedLocal(text: string): boolean {
  const t = normalize(text);
  return includesAny(t, [
    "no he definido presupuesto",
    "no tengo presupuesto",
    "sin presupuesto",
    "no defini presupuesto",
    "no se el presupuesto",
    "no se cuanto",
    "no tengo tope",
    "sin tope",
    "no importa el precio",
    "mostrame opciones",
    "pasame opciones",
    "tirame opciones",
    "dame opciones",
    "lo mas barato",
  ]);
}

function needsConsultativeIntake(text: string, ctx?: InspectorContext): boolean {
  const blob = conversationText(text, ctx);
  if (
    resolveFocusedProduct({
      latestUserText: text,
      conversationBlob: blob,
      lastProductIds: ctx?.lastProductIds,
    })
  ) {
    return false;
  }
  const category = detectCategory(blob) ?? detectCategory(text);
  if (
    category !== "portatiles" &&
    category !== "tablets" &&
    category !== "monitores"
  ) {
    return false;
  }

  // Ya hay preferencia de uso/software en este mensaje o en el hilo
  if (hasLaptopPreferenceSignal(blob)) return false;

  // El usuario pide el inventario completo a propósito
  if (
    includesAny(normalize(blob), [
      "mostrar todos",
      "mostrame todos",
      "todas las opciones",
      "ver todo",
      "todo el catalogo",
      "listame todos",
      "pasame opciones",
      "mostrame opciones",
    ])
  )
    return false;

  return true;
}

function consultativeIntakeReply(category: ProductCategory | null): InspectorReply {
  const label =
    category === "tablets"
      ? "tablet"
      : category === "monitores"
        ? "monitor"
        : "portátil";

  return {
    content: polishAdvisorContent(
      [
        `Dale. Un ${label} se elige mejor por el uso que por la marca.`,
        `Contame cómo sería un día típico con él: ¿más trabajo o estudio, diseño, juegos, o un mix?`,
        `Con eso te acoto opciones reales y después afinamos plata en COP.`,
      ].join("\n\n")
    ),
  };
}

function softBudgetAskReply(category: ProductCategory | null): InspectorReply {
  const label =
    category === "tablets"
      ? "tablet"
      : category === "monitores"
        ? "monitor"
        : category === "portatiles"
          ? "portátil"
          : "equipo";

  return {
    content: polishAdvisorContent(
      [
        `Listo, con el uso ya puedo filtrar ${label}s con criterio.`,
        `¿Tenés un tope aproximado en COP? Aunque sea redondo (1.5, 2 o 3 millones) o un rango “entre X y Y”.`,
        `Si todavía no lo definiste, decime “mostrame opciones” y te armo dos rangos típicos.`,
      ].join("\n\n")
    ),
  };
}

function softRecommendWithoutBudget(
  category: ProductCategory,
  blob: string
): InspectorReply {
  let pool = getProductsByCategory(category);
  if (category === "portatiles") pool = pool.filter(isCompleteLaptop);

  const ranked = [...pool].sort((a, b) => {
    const va = a.variant === "recommended" ? 2 : a.variant === "anchor" ? 1 : 0;
    const vb = b.variant === "recommended" ? 2 : b.variant === "anchor" ? 1 : 0;
    if (vb !== va) return vb - va;
    return a.price - b.price;
  });

  const cheaper = ranked.slice(0, Math.ceil(ranked.length / 2));
  const pricier = ranked.slice(Math.ceil(ranked.length / 2));
  const pickA = cheaper[0] ?? ranked[0];
  const pickB =
    pricier.find((p) => p.slug !== pickA?.slug) ??
    ranked.find((p) => p.slug !== pickA?.slug);
  const picked = [pickA, pickB].filter((p): p is Product => Boolean(p)).slice(0, 2);

  if (picked.length === 0) {
    return {
      content: polishAdvisorContent(
        `En ${getCategoryName(category).toLowerCase()} no tengo un match claro ahora. Contame un detalle fino (tamaño, resolución o uso) y lo afinamos.`
      ),
    };
  }

  const label = getCategoryName(category).toLowerCase();
  const inchesMatch = blob.match(/\b(\d{2})\s*(?:pulgadas|"|''|”)?\b/i);
  const sizeHint =
    category === "monitores" && inchesMatch?.[1]
      ? ` Priorizo cerca de ${inchesMatch[1]}" cuando hay match.`
      : "";

  const whyPrimary =
    category === "monitores"
      ? `Me centro en el panel (tamaño y claridad) para tu uso, no en RAM ni CPU del PC.${sizeHint}`
      : `Te dejo una entrada accesible y otra un poco más holgada para que veas el salto real.`;

  return {
    content: buildCardAwareAdvice({
      mirror: `Sin tope fijo, te dejo ${picked.length === 1 ? "una opción clara" : "dos rangos típicos"} de ${label}.`,
      whyPrimary,
      altTradeoff:
        picked.length > 1
          ? "Alternativa: la segunda si preferís un poco más de holgura y el salto vale la pena."
          : null,
      closing:
        "Abrí la ficha que más te cierre; si falta algo (tamaño, Hz, presupuesto), lo afinamos en un mensaje.",
    }),
    productIds: picked.map((p) => p.slug),
  };
}

function detectCategory(text: string): ProductCategory | null {
  const t = normalize(text);

  // Recambio explícito (batería/cargador) no es categoría portátiles ni monitores.
  if (
    includesAny(t, [
      "bateria de",
      "bateria para",
      "baterias",
      "cargador de",
      "cargador para",
    ]) &&
    !includesAny(t, ["buena bateria", "autonomia", "horas de bateria", "bateria que dure"])
  ) {
    return "accesorios";
  }

  // Orden: más específico primero (tablets / recambios antes que portátiles genéricos)
  const order: ProductCategory[] = [
    "accesorios",
    "tablets",
    "portatiles",
    "monitores",
    "webcams",
    "mouses",
    "audio",
    "impresion",
    "componentes",
  ];

  for (const cat of order) {
    const aliases = CATEGORY_ALIASES[cat];
    if (!aliases) continue;
    if (includesAny(t, aliases)) return cat;
    // Fuzzy solo para nombres de categoría (typos). Nunca “fuente”≈“cuenta”.
    if (cat === "componentes") continue;
    const typoTargets = aliases.filter((a) => a.length >= 6 && !a.includes(" "));
    if (fuzzyIncludes(t, typoTargets, 1)) return cat;
    if (fuzzyIncludes(t, typoTargets.filter((a) => a.length >= 8), 2)) return cat;
  }

  // “pc” solo / escritorio → componentes si habla de upgrade; si no, no forzar
  if (/\bpc\b/.test(t) && includesAny(t, ["armar", "upgrade", "mejorar", "escritorio"])) {
    return "componentes";
  }

  // 2da / usado sin categoría explícita → suele ser portátil
  if (fuzzyIncludes(t, REFURBISHED_ALIASES, 1)) return "portatiles";

  return null;
}

function wantsRefurbished(text: string): boolean {
  return fuzzyIncludes(normalize(text), REFURBISHED_ALIASES, 1);
}

function isShoppingQuery(text: string): boolean {
  const t = normalize(text);
  return includesAny(t, SHOPPING_VERBS) || /^(un|una|el|la)\s+\w+/.test(t);
}

/** Exported for the Phase 4 deterministic-first router. */
export function detectInspectorIntent(text: string): Intent {
  return detectIntent(text);
}

function detectIntent(text: string): Intent {
  const t = normalize(text);
  const short = t.split(" ").length <= 3;
  const category = detectCategory(t);
  const shopping = isShoppingQuery(t);

  if (short && includesAny(t, ["hola", "buenas", "buen dia", "buenos dias", "hey", "que tal"]))
    return "greet";
  if (includesAny(t, ["gracias", "thank", "listo gracias", "ok gracias"])) return "thanks";

  const storeKind = detectStoreContactKind(text);
  if (storeKind === "whatsapp") return "contact";
  if (storeKind === "store") return "store";
  if (storeKind === "channels") return "contact";
  if (
    includesAny(t, ["que puedes", "que sabes", "ayuda", "como funciona", "que haces", "asesorame"]) &&
    !category
  )
    return "help";
  if (includesAny(t, ["que venden", "catalogo", "que tienen", "inventario", "categorias"]))
    return "catalog";
  if (includesAny(t, ["comparar", "comparacion", " vs ", "versus", "diferencia", "cual es mejor"]))
    return "compare";
  if (includesAny(t, ["combo", "complement", "va bien con", "junto con", "compatible con", "kit completo"]))
    return "complement";

  // “busco un portátil / cámara / monitor” → categoría, no ficha suelta
  if (category && (shopping || short)) return "category";

  if (
    includesAny(t, ["presupuesto", "millon", "barato", "econom", "cuesta", "precio", "alcance", "hasta "]) &&
    extractBudget(t) != null
  )
    return "budget";

  const productHits = findProductsInText(t, { allowBroadSearch: false });
  if (productHits.length > 0 && !shopping) return "product";

  if (category || detectUsage(t)) return "category";
  if (shopping) return "setup";
  if (includesAny(t, ["hola", "buenas"])) return "greet";
  return "fallback";
}

function findProductsInText(
  text: string,
  opts: { allowBroadSearch?: boolean } = {}
): Product[] {
  const named = resolveMentionedProducts(text, { limit: 4 });
  if (named.length > 0) return named;

  if (opts.allowBroadSearch === false) return [];
  const t = normalize(text);
  if (detectCategory(t) || t.split(" ").length > 6) return [];

  const searched = searchProducts(text);
  if (searched.length > 3) return [];
  return searched.filter((p, i, arr) => arr.findIndex((x) => x.slug === p.slug) === i);
}

function inferUsageFromSoftware(signals: SoftwareSignal[]): UsageProfile | null {
  if (signals.includes("gaming_titles") || signals.includes("streaming")) return "gaming";
  if (signals.includes("video_edit") || signals.includes("3d_cad") || signals.includes("design_2d"))
    return "creator";
  if (signals.includes("office_suite") || signals.includes("browser_heavy") || signals.includes("dev"))
    return "office";
  return null;
}

function resolveUsage(text: string): UsageProfile | null {
  const signals = detectSoftwareSignals(text);
  const fromSoft = inferUsageFromSoftware(signals);
  // Software explícito manda sobre señales genéricas (“trabajo”, “reuniones”)
  if (fromSoft === "creator" || fromSoft === "gaming") return fromSoft;
  return detectUsage(text) ?? fromSoft;
}

function scoreProduct(
  product: Product,
  opts: {
    text: string;
    category: ProductCategory | null;
    usage: UsageProfile | null;
    budget: number | null;
    budgetMin?: number | null;
    signals?: SoftwareSignal[];
  }
): number {
  const t = opts.text;
  const signals = opts.signals ?? [];
  let score = 0;

  if (opts.category === "portatiles" && !isCompleteLaptop(product)) return -999;
  if (opts.category && storefrontCategoryForProduct(product) === opts.category) score += 46;
  else if (opts.category && product.category === opts.category) score += 20;
  if (opts.usage && product.usageProfile === opts.usage) score += 34;
  if (product.variant === "recommended") score += 10;
  if (product.variant === "anchor" && opts.usage === "gaming") score += 12;

  const certaintyBoost = { alto: 12, medio: 6, condicionado: 2 }[product.certainty];
  score += certaintyBoost;

  const bag = normalize(
    [
      product.name,
      product.brand,
      product.certaintyProfile,
      product.verdict,
      ...product.specsHighlight,
    ].join(" ")
  );

  for (const word of t.split(" ").filter((w) => w.length > 3)) {
    if (bag.includes(word)) score += 4;
  }

  // Preferencias de carga de trabajo
  const ram = product.filterSpecs.ramGb ?? 0;
  const gpu = Boolean(product.filterSpecs.dedicatedGpu);

  if (signals.includes("video_edit") || signals.includes("3d_cad")) {
    if (ram >= 32) score += 18;
    else if (ram >= 16) score += 10;
    if (gpu) score += 16;
    else score -= 12;
  } else if (signals.includes("design_2d")) {
    if (ram >= 16) score += 14;
    if (gpu) score += 6;
  } else if (signals.includes("gaming_titles") || signals.includes("streaming")) {
    if (gpu) score += 20;
    else score -= 20;
    if (product.filterSpecs.screenHz && product.filterSpecs.screenHz >= 120) score += 8;
  } else if (signals.includes("office_suite") || signals.includes("browser_heavy") || signals.includes("dev")) {
    if (!gpu) score += 8; // no pagar GPU de más
    if (ram >= 16) score += 8;
    if (gpu && opts.usage === "office") score -= 6;
  }

  if (opts.usage === "business") {
    if (!gpu) score += 10;
    if (ram >= 16) score += 14;
    else if (ram > 0 && ram < 8) score -= 16;
  }

  if (opts.budget != null) {
    const min = opts.budgetMin ?? null;
    if (min != null && product.price < min * 0.9) score -= 36;
    if (min != null && product.price >= min && product.price <= opts.budget) score += 22;
    if (product.price <= opts.budget) score += 28;
    else if (product.price <= opts.budget * 1.12) score += 10;
    else score -= 40;

    if (product.price <= opts.budget) {
      const floor = min ?? Math.round(opts.budget * 0.45);
      const span = Math.max(opts.budget - floor, 1);
      const inBand = Math.min(Math.max(product.price, floor), opts.budget);
      score += Math.round(((inBand - floor) / span) * 8);
    }
  }

  return score;
}

function rankProducts(
  text: string,
  opts?: {
    category?: ProductCategory | null;
    usage?: UsageProfile | null;
    budget?: number | null;
    signals?: SoftwareSignal[];
    limit?: number;
  }
): Product[] {
  const category = opts?.category ?? detectCategory(text);
  const signals = opts?.signals ?? detectSoftwareSignals(text);
  const usage = opts?.usage ?? resolveUsage(text);
  const range = extractBudgetRange(text);
  const budget = opts?.budget ?? range?.max ?? null;
  const budgetMin = range?.min ?? null;
  const limit = opts?.limit ?? 4;

  let pool = getRuntimeProducts();
  if (category) pool = getProductsByCategory(category);
  if (category === "portatiles") pool = pool.filter(isCompleteLaptop);
  // Reacondicionados pausados: el pool público ya es solo nuevo.
  if (pool.length === 0) pool = getRuntimeProducts().filter((p) =>
    category === "portatiles" ? isCompleteLaptop(p) : true
  );

  return [...pool]
    .map((p) => ({
      p,
      s: scoreProduct(p, {
        text: normalize(text),
        category,
        usage,
        budget,
        budgetMin,
        signals,
      }),
    }))
    .filter((x) => x.s > 8)
    .sort((a, b) => b.s - a.s || a.p.price - b.p.price)
    .slice(0, limit)
    .map((x) => x.p);
}

function matchScenario(text: string) {
  const t = normalize(text);
  let best: { scenario: (typeof advisorScenarios)[number]; score: number } | null = null;

  for (const scenario of advisorScenarios) {
    let score = 0;
    const label = normalize(scenario.label);
    const ctx = scenario.context
      ? normalize(`${scenario.context.uso} ${scenario.context.presupuesto} ${scenario.context.prioridad}`)
      : "";
    const userMsg = scenario.messages.find((m) => m.role === "user");
    const corpus = `${label} ${ctx} ${userMsg ? normalize(userMsg.content) : ""}`;

    for (const word of t.split(" ").filter((w) => w.length > 3)) {
      if (corpus.includes(word)) score += 3;
    }
    if (includesAny(t, ["gamer", "gaming", "jugar"]) && corpus.includes("gamer")) score += 8;
    if (includesAny(t, ["webcam", "videollamada", "remoto"]) && corpus.includes("webcam")) score += 10;
    if (includesAny(t, ["portatil", "laptop"]) && corpus.includes("portatil")) score += 10;
    if (includesAny(t, ["ticket", "pos", "negocio", "comercio"]) && corpus.includes("negocio")) score += 12;
    if (includesAny(t, ["periferico", "diadema", "mouse"]) && corpus.includes("setup")) score += 6;

    if (!best || score > best.score) best = { scenario, score };
  }

  return best && best.score >= 10 ? best.scenario : null;
}

function oneLineWhy(
  p: Product,
  usage: UsageProfile | null,
  signals: SoftwareSignal[]
): string {
  if (usage === "business") {
    return "Para mostrador priorizo RAM y que aguante el día (caja, WhatsApp, inventario), sin pagar GPU de más.";
  }
  if (usage === "gaming" && p.filterSpecs.dedicatedGpu) {
    return "Para gaming priorizo GPU dedicada real, no solo look gamer.";
  }
  if (usage === "creator" || signals.includes("video_edit") || signals.includes("design_2d")) {
    return "Para creación priorizo holgura de RAM (y GPU si el trabajo lo pide) para que no se quede corto en 12–18 meses.";
  }
  if (usage === "office") {
    return "Para oficina y reuniones priorizo holgura de RAM y no pagar gráfica dedicada de más.";
  }
  const verdict = p.verdict.trim();
  if (verdict.length > 0 && verdict.length <= 140) return verdict;
  if (verdict.length > 140) return `${verdict.slice(0, 137)}…`;
  return "Encaja con lo que me contaste por certeza de uso y precio, sin sobredimensionar.";
}

function replyWithProducts(
  intro: string,
  picked: Product[],
  closing?: string,
  opts?: {
    usage?: UsageProfile | null;
    signals?: SoftwareSignal[];
    detailed?: boolean;
  }
): InspectorReply {
  if (picked.length === 0) {
    return {
      content: polishAdvisorContent(
        "Con eso no me alcanza para filtrar bien. Contame qué buscás (portátil, monitor, cámara…), para qué lo usás y, si tenés, un tope en COP."
      ),
    };
  }

  const usage = opts?.usage ?? null;
  const signals = opts?.signals ?? [];
  const primary = picked[0]!;
  const alt = picked[1];

  const whyPrimary = oneLineWhy(primary, usage, signals);
  const altTradeoff =
    alt != null
      ? `Alternativa: la segunda si preferís otro equilibrio (precio, potencia o comodidad).`
      : null;

  return {
    content: buildCardAwareAdvice({
      mirror: intro.trim(),
      whyPrimary:
        picked.length === 1
          ? whyPrimary
          : `${whyPrimary} Abajo te dejo ${picked.length === 2 ? "dos" : "varias"} opciones en tarjeta.`,
      altTradeoff,
      closing:
        closing ??
        "Abrí la ficha de la principal; si querés, comparamos dos o afinamos presupuesto.",
    }),
    productIds: picked.map((p) => p.slug),
  };
}

function profileSummaryLabel(
  usage: UsageProfile | null,
  signals: SoftwareSignal[],
  budget: number | null,
  budgetMin: number | null = null
): string {
  const usoLabel: Record<UsageProfile, string> = {
    gaming: "gaming",
    office: "oficina / productividad",
    creator: "creación (diseño o edición)",
    business: "negocio",
    general: "uso general",
  };

  const soft: string[] = [];
  if (signals.includes("design_2d")) soft.push("diseño 2D");
  if (signals.includes("video_edit")) soft.push("edición de video");
  if (signals.includes("3d_cad")) soft.push("3D / CAD");
  if (signals.includes("office_suite")) soft.push("Office");
  if (signals.includes("browser_heavy")) soft.push("navegación intensa");
  if (signals.includes("dev")) soft.push("desarrollo");
  if (signals.includes("gaming_titles")) soft.push("juegos");
  if (signals.includes("streaming")) soft.push("streaming");

  const parts = [
    usage ? usoLabel[usage] : null,
    soft.length ? `software: ${soft.slice(0, 3).join(", ")}` : null,
    budget != null && budgetMin != null
      ? `rango ${formatMoney(budgetMin)}–${formatMoney(budget)}`
      : budget != null
        ? `tope ~${formatMoney(budget)}`
        : null,
  ].filter(Boolean);

  return parts.join(" · ") || "preferencias que me compartiste";
}

function handleLaptopAdvisory(blob: string): InspectorReply {
  const signals = detectSoftwareSignals(blob);
  const usage = resolveUsage(blob);
  const range = extractBudgetRange(blob);
  const budget = range?.max ?? null;
  const budgetMin = range?.min ?? null;

  let pool = getProductsByCategory("portatiles").filter(isCompleteLaptop);
  if (usage) {
    const filtered = pool.filter((p) => p.usageProfile === usage);
    // Solo endurecer el filtro si hay masa crítica; si no, ranking por score
    if (filtered.length >= 3) pool = filtered;
  }
  if (budget != null) {
    const ceiling = budget * 1.08;
    const floor = budgetMin != null ? budgetMin * 0.9 : 0;
    const inBand = pool.filter((p) => p.price >= floor && p.price <= ceiling);
    if (inBand.length >= 2) pool = inBand;
    else {
      const under = pool.filter((p) => p.price <= ceiling);
      if (under.length >= 2) pool = under;
    }
  }

  const ranked = [...pool]
    .map((p) => ({
      p,
      s: scoreProduct(p, {
        text: normalize(blob),
        category: "portatiles",
        usage,
        budget,
        budgetMin,
        signals,
      }),
    }))
    .filter((x) => x.s > 8)
    .sort((a, b) => b.s - a.s || a.p.price - b.p.price)
    .map((x) => x.p);

  const picked = ranked.slice(0, 4);

  if (picked.length === 0) {
    return {
      content:
        "Con ese perfil no encuentro un portátil claro en el catálogo actual. Contame si podés subir el presupuesto o si priorizás movilidad vs potencia.",
    };
  }

  const profile = profileSummaryLabel(usage, signals, budget, budgetMin);
  const diagnosis =
    usage === "business"
      ? "Lo leí como equipo de mostrador: caja, WhatsApp, inventario y un día largo encendido. No hace falta GPU dedicada; sí hace falta RAM y un chasis que no se quede corto a mitad de jornada."
      : usage === "creator" || signals.includes("video_edit") || signals.includes("3d_cad")
        ? "Prioricé RAM suficiente y, cuando aplica, GPU dedicada para que el equipo no se quede corto en 12–18 meses."
        : usage === "gaming"
          ? "Prioricé GPU dedicada y pantallas que acompañen el juego. Evité “look gamer” sin potencia real."
          : usage === "office"
            ? "Para tu día a día (documentos, navegador, reuniones) priorizo holgura de RAM y no pagar gráfica dedicada."
            : "Ordené por certeza de uso y relación precio/especificaciones, sin mezclar recambios (batería/cargador) con equipos.";

  const intro = [
    `Con lo que me contaste (${profile}) me quedo con ${picked.length} portátiles: equipos completos, no accesorios.`,
    diagnosis,
  ].join("\n\n");

  return replyWithProducts(
    intro,
    picked,
    usage === "business"
      ? "Si querés, afinamos por si el local es más caja/WhatsApp o también diseño de contenido, o te paso el WhatsApp del equipo con este contexto."
      : "Si querés, comparamos dos de estas en detalle o ajustamos por presupuesto / peso / pantallas.",
    { usage, signals, detailed: true }
  );
}

function handleContactOrStore(text: string, ctx?: InspectorContext): InspectorReply {
  const kind = detectStoreContactKind(text) ?? "channels";
  const userTexts = [...(ctx?.recentUserTexts ?? []), text];
  const names = (ctx?.lastProductIds ?? [])
    .map((id) => getProductBySlug(id)?.name)
    .filter((n): n is string => Boolean(n));
  const url = buildInspectorWhatsAppUrl({
    userTexts,
    productNames: names,
    reasonLabel:
      kind === "store" ? "Consulta por el local físico" : "Consulta por WhatsApp desde el Inspector",
  });
  return { content: storefrontReply(kind, url) };
}

function handleGreet(): InspectorReply {
  return {
    content: polishAdvisorContent(
      [
        "Hola. Soy el Inspector, asesor técnico de Gadget Technology.",
        "Antes de tirarte modelos, me gusta entender qué querés lograr con el equipo.",
        "Contame qué te trae por acá y cómo sería usarlo en tu día a día.",
      ].join("\n\n")
    ),
  };
}

function handleThanks(): InspectorReply {
  return {
    content: polishAdvisorContent(
      "Listo. Si querés, en el próximo mensaje comparamos opciones o afinamos por uso y presupuesto."
    ),
  };
}

function handleHelp(): InspectorReply {
  return {
    content: polishAdvisorContent(
      [
        "Te ayudo a comprar con criterio técnico, sin empujar lo más caro.",
        [
          "• Entender tu uso real",
          "• Acotar por presupuesto en COP",
          "• Comparar 2 opciones con trade-offs claros",
          "• Sugerir complementos que sí sumen",
        ].join("\n"),
        "Empezá con algo como: “busco un monitor para programar” o “necesito un portátil para la U”.",
      ].join("\n\n")
    ),
  };
}

function handleCatalog(): InspectorReply {
  const byCat = getRuntimeCategories().map((c, i) => `${i + 1}. ${c.name}: ${c.insight}`);

  return {
    content: [
      "Así está el catálogo con el que trabajo ahora:",
      "",
      ...byCat,
      "",
      "Decime qué categoría te interesa o tu caso de uso. Yo reduzco a lo que tiene sentido.",
    ].join("\n"),
  };
}

function handleProductDetail(hits: Product[], ctx?: InspectorContext): InspectorReply {
  const p = hits[0];
  if (!p) {
    return {
      content: polishAdvisorContent(
        "No me quedó claro el modelo. Pegame el nombre de la ficha o decime marca y configuración."
      ),
    };
  }
  return handleFocusedProductTurn(p, p.name, ctx);
}

function catalogRamLabel(product: Product): string | null {
  if (product.filterSpecs.ramGb) return `${product.filterSpecs.ramGb} GB de RAM`;
  const ramSpec = product.specsHighlight.find((s) => /ram/i.test(s));
  return ramSpec ?? null;
}

function catalogStorageLabel(product: Product): string | null {
  const storage = product.specsHighlight.find((s) =>
    /ssd|hdd|nvme|almacen|disco|gb|tb/i.test(s)
  );
  return storage ?? null;
}

function handleFocusedProductTurn(
  product: Product,
  userText: string,
  ctx?: InspectorContext,
  opts?: { rejected?: boolean }
): InspectorReply {
  const t = normalize(userText);
  const ram = catalogRamLabel(product);
  const storage = catalogStorageLabel(product);
  const factoryBits = [ram, storage].filter(Boolean).join(" y ");
  const waUrl = buildInspectorWhatsAppUrl({
    userTexts: [...(ctx?.recentUserTexts ?? []), userText],
    productNames: [product.name],
    reasonLabel: "Consulta de ficha desde el Inspector",
  });

  if (opts?.rejected) {
    return {
      content: polishAdvisorContent(
        [
          `Tenés razón, me fui de tema. Estabas en ${product.name}, no en esas otras opciones.`,
          "Seguimos con ese modelo. Si querés, te confirmo RAM, disco, uso real o si hay un hueco para tu caso.",
        ].join("\n\n")
      ),
      productIds: [product.slug],
    };
  }

  const asksMilitary = includesAny(t, [
    "militar",
    "mil-std",
    "mil std",
    "rugged",
    "certificacion militar",
  ]);
  if (asksMilitary) {
    return {
      content: polishAdvisorContent(
        [
          `En la ficha de ${product.name} no figura certificación militar (MIL-STD).`,
          "Esa norma es típica de equipos rugged, no de una línea de uso general como esta.",
          `Si la necesitás como requisito, el equipo te confirma la hoja técnica: ${waUrl}`,
        ].join("\n\n")
      ),
      productIds: [product.slug],
    };
  }

  const asksUpgrade = includesAny(t, [
    "ampliar",
    "actualiz",
    "upgrade",
    "ranura",
    "soldada",
    "extraible",
    "mejorar la ram",
    "mejorar ram",
    "mas ram",
    "mas memoria",
    "cambiar el ssd",
    "cambiar ssd",
    "se le puede",
    "se le podra",
    "se puede mejorar",
    "se puede ampliar",
    "es actualizable",
    "es expandible",
  ]);
  if (asksUpgrade) {
    const known = factoryBits
      ? `De fábrica sale con ${factoryBits}.`
      : `En catálogo figura ${product.name} tal como viene de fábrica.`;
    return {
      content: polishAdvisorContent(
        [
          known,
          "No me figura si la RAM va soldada, si hay ranura libre o si el SSD se puede cambiar. No te voy a inventar el dato.",
          `Si querés confirmarlo con ficha de fábrica, el equipo te atiende acá: ${waUrl}`,
        ].join("\n\n")
      ),
      productIds: [product.slug],
    };
  }

  if (isProductSpecQuestion(userText) || isProductDeicticFollowUp(userText)) {
    const gpu = product.filterSpecs.dedicatedGpu
      ? `Trae GPU dedicada${product.filterSpecs.gpuFamily ? ` (${product.filterSpecs.gpuFamily})` : ""}.`
      : isCompleteLaptop(product)
        ? "No trae GPU dedicada: es iGPU, bien para oficina y estudio, corto para juegos exigentes."
        : null;
    return {
      content: polishAdvisorContent(
        [
          `Seguimos con ${product.name}.`,
          [factoryBits ? `Configuración de ficha: ${factoryBits}.` : null, gpu]
            .filter(Boolean)
            .join(" "),
          `Precio de referencia: ${formatMoney(product.price)}.`,
          "Si una spec no está en ficha (peso, batería, ranuras, certificaciones), te lo digo en vez de inventarla. ¿Qué dato te falta?",
        ]
          .filter(Boolean)
          .join("\n\n")
      ),
      productIds: [product.slug],
    };
  }

  const usageHint = isCompleteLaptop(product)
    ? "Es un portátil de uso general (estudio, Office, pestañas). No asumo gaming ni edición pesada salvo que me lo cuentes."
    : product.verdict.length <= 180
      ? product.verdict
      : `${product.verdict.slice(0, 177)}…`;

  return {
    content: polishAdvisorContent(
      [
        `Sí, ${product.name} está en catálogo.`,
        factoryBits
          ? `Sale con ${factoryBits}. Precio de referencia: ${formatMoney(product.price)}.`
          : `Precio de referencia: ${formatMoney(product.price)}.`,
        usageHint,
        "Abrí la ficha para el detalle. Si me contás para qué lo querés usar, te digo si te cierra o si hay un hueco.",
      ].join("\n\n")
    ),
    productIds: [product.slug],
  };
}

function isExplicitComparePhrase(text: string): boolean {
  const t = normalize(text);
  return includesAny(t, [
    "comparar",
    "comparacion",
    "compará",
    "compara ",
    " vs ",
    "versus",
    "diferencia entre",
    "diferencias entre",
    "en que se diferencian",
    "en qué se diferencian",
  ]);
}

function isVagueComparePhrase(text: string): boolean {
  const t = normalize(text);
  if (isExplicitComparePhrase(t)) return false;
  return includesAny(t, [
    "cual es mejor",
    "cuál es mejor",
    "que es mejor",
    "qué es mejor",
    "cual me conviene",
    "cuál me conviene",
    "diferencia",
    "diferencias",
    "y el otro",
    "o el otro",
  ]);
}

/** Criterios de decisión anclados al uso (no ficha de marketing). */
function compareDecisionPoints(
  a: Product,
  b: Product,
  usage: UsageProfile | null,
  signals: SoftwareSignal[]
): string[] {
  const points: string[] = [];
  const cat = a.category === b.category ? a.category : null;

  const ramA = a.filterSpecs.ramGb;
  const ramB = b.filterSpecs.ramGb;
  const gpuA = Boolean(a.filterSpecs.dedicatedGpu);
  const gpuB = Boolean(b.filterSpecs.dedicatedGpu);
  const hzA = a.filterSpecs.refreshHz ?? a.filterSpecs.screenHz;
  const hzB = b.filterSpecs.refreshHz ?? b.filterSpecs.screenHz;
  const priceDelta = Math.abs(a.price - b.price);

  if (usage === "gaming" || signals.includes("gaming_titles") || signals.includes("streaming")) {
    if (gpuA !== gpuB) {
      points.push(
        `GPU: ${gpuA ? a.name.split(" ").slice(0, 3).join(" ") : b.name.split(" ").slice(0, 3).join(" ")} trae gráfica dedicada; el otro no. En gaming eso suele decidir más que el marketing RGB.`
      );
    }
    if (hzA && hzB && hzA !== hzB) {
      points.push(`Refresco: ${hzA} Hz vs ${hzB} Hz: importa si tu juego/setup realmente los aprovecha.`);
    }
    points.push(
      `Presupuesto gaming: la diferencia es ${formatMoney(priceDelta)}. Pagá de más solo si ese salto se nota en tu uso.`
    );
  } else if (
    usage === "creator" ||
    signals.includes("design_2d") ||
    signals.includes("video_edit") ||
    signals.includes("3d_cad")
  ) {
    if (ramA && ramB && ramA !== ramB) {
      points.push(`RAM: ${ramA} GB vs ${ramB} GB: en edición/diseño la memoria evita trabarse antes que “más marca”.`);
    }
    if (gpuA !== gpuB) {
      points.push(
        `Aceleración: ${gpuA || gpuB ? "uno trae GPU dedicada (mejor para video/3D)" : "ambos sin GPU dedicada"}.`
      );
    }
    const oledA = a.filterSpecs.screenOled;
    const oledB = b.filterSpecs.screenOled;
    if (oledA !== oledB) {
      points.push(`Pantalla: ${oledA || oledB ? "uno es OLED (mejor contraste para foto/video)" : "ambos paneles similares"}.`);
    }
  } else if (usage === "office" || usage === "business" || signals.includes("office_suite") || signals.includes("browser_heavy")) {
    points.push(
      `Uso diario (Office/reuniones): priorizá comodidad, mic/cámara según el equipo, y no pagar GPU que no vas a usar.`
    );
    if (ramA && ramB && ramA !== ramB) {
      points.push(`Multitarea: ${ramA} GB vs ${ramB} GB de RAM: con muchas pestañas y Zoom, más RAM se nota.`);
    }
  } else if (cat === "webcams") {
    const resA = a.filterSpecs.maxResolution;
    const resB = b.filterSpecs.maxResolution;
    if (resA || resB) {
      points.push(
        `Imagen: ${resA ?? "n/d"} vs ${resB ?? "n/d"}. 4K solo vale si tu conexión, luz y software lo aprovechan; en reuniones a menudo gana estabilidad 1080p.`
      );
    }
    if (a.filterSpecs.hdr !== b.filterSpecs.hdr) {
      points.push(`HDR: ${a.filterSpecs.hdr ? a.name.split(" ")[0] : b.name.split(" ")[0]} lo trae: útil con luz irregular, no magia en cuartos oscuros.`);
    }
  } else if (cat === "monitores") {
    if (hzA && hzB && hzA !== hzB) {
      points.push(`Hz: ${hzA} vs ${hzB}. Sin GPU que los mueva, el refresco alto sobra.`);
    }
    const resA = a.filterSpecs.resolution;
    const resB = b.filterSpecs.resolution;
    if (resA && resB && resA !== resB) {
      points.push(`Resolución: ${resA} vs ${resB}: más píxeles piden GPU/escalado a cambio.`);
    }
  } else if (cat === "mouses" || cat === "audio") {
    const wirelessA = a.filterSpecs.wireless ?? a.filterSpecs.connection === "wireless";
    const wirelessB = b.filterSpecs.wireless ?? b.filterSpecs.connection === "wireless";
    if (wirelessA !== wirelessB) {
      points.push(`Conectividad: uno es inalámbrico y el otro no: decide según escritorio fijo vs movilidad.`);
    }
  }

  // Siempre un punto de precio + perfil
  points.push(
    `Precio: ${formatMoney(a.price)} vs ${formatMoney(b.price)} (Δ ${formatMoney(priceDelta)}).`
  );
  points.push(
    `Perfil de catálogo: “${a.certaintyProfile}” vs “${b.certaintyProfile}”.`
  );

  return points.slice(0, 5);
}

function pickCompareWinner(
  a: Product,
  b: Product,
  usage: UsageProfile | null
): { winner: Product; runner: Product; why: string } {
  const cheaper = a.price <= b.price ? a : b;
  const pricier = a.price > b.price ? a : b;

  if (usage === "gaming") {
    const gpuWinner = a.filterSpecs.dedicatedGpu && !b.filterSpecs.dedicatedGpu
      ? a
      : b.filterSpecs.dedicatedGpu && !a.filterSpecs.dedicatedGpu
        ? b
        : null;
    if (gpuWinner) {
      const other = gpuWinner.slug === a.slug ? b : a;
      return {
        winner: gpuWinner,
        runner: other,
        why: "para gaming priorizo GPU dedicada real sobre el resto del marketing",
      };
    }
  }

  if (usage === "office" || usage === "business") {
    return {
      winner: cheaper,
      runner: pricier,
      why: "para oficina/reuniones suele ganar no pagar de más por potencia que no usás",
    };
  }

  if (usage === "creator") {
    const ramA = a.filterSpecs.ramGb ?? 0;
    const ramB = b.filterSpecs.ramGb ?? 0;
    if (ramA !== ramB) {
      const winner = ramA > ramB ? a : b;
      const runner = winner.slug === a.slug ? b : a;
      return {
        winner,
        runner,
        why: "para creación priorizo holgura de RAM (y GPU si el trabajo lo pide)",
      };
    }
  }

  if (pricier.certainty === "alto" && cheaper.certainty !== "alto") {
    return {
      winner: pricier,
      runner: cheaper,
      why: "si el uso lo justifica, la opción con más certeza de catálogo; si el presupuesto manda, la otra",
    };
  }

  return {
    winner: cheaper,
    runner: pricier,
    why: "con la info actual, la lectura responsable es no pagar de más sin un salto claro de uso",
  };
}

function handleCompare(text: string, ctx?: InspectorContext): InspectorReply {
  const blob = conversationText(text, ctx);
  const usage = resolveUsage(blob);
  const signals = detectSoftwareSignals(blob);
  const needKnown =
    Boolean(usage) || signals.length > 0 || hasLaptopPreferenceSignal(blob);

  const focused = resolveFocusedProduct({
    latestUserText: text,
    conversationBlob: blob,
    lastProductIds: ctx?.lastProductIds,
  });
  if (focused && !isExplicitComparePhrase(text) && !isVagueComparePhrase(text)) {
    return handleFocusedProductTurn(focused, text, ctx);
  }

  const explicitPair = resolveComparePair(text);
  const namedInMessage = explicitPair ?? findProductsInText(text);
  let picks = [...namedInMessage];
  const fromContext =
    picks.length < 2 && ctx?.lastProductIds?.length
      ? ctx.lastProductIds
          .map((id) => getProductBySlug(id))
          .filter((p): p is Product => !!p)
          .filter((p) => !focused || p.category === focused.category)
      : [];

  if (picks.length < 2 && fromContext.length > 0) {
    picks = [...picks, ...fromContext];
  }

  picks = picks.filter((p, i, arr) => arr.findIndex((x) => x.slug === p.slug) === i);

  if (
    isVagueComparePhrase(text) &&
    namedInMessage.length === 0 &&
    fromContext.length === 0
  ) {
    return {
      content: [
        "¿Cuál es mejor depende del par que quieras contrastar.",
        "Nombrá dos productos del catálogo, o decime “la primera y la segunda” si ya te sugerí opciones en este hilo.",
      ].join(" "),
    };
  }

  // Nombró dos modelos (“A vs B”) pero alguno no está: preguntar, nunca
  // rellenar con productos del ranking que el cliente no pidió.
  const sides = splitComparePhrase(text);
  if (picks.length < 2 && sides) {
    const missing = sides.filter((side) => !resolveProductPhrase(side));
    return {
      content: [
        missing.length > 0
          ? `No encuentro “${missing.join("” ni “")}” en el catálogo actual.`
          : "No tengo claro cuáles dos productos querés contrastar.",
        "Decime el modelo exacto (como aparece en la ficha) o elegí dos de las opciones que te mostré, y te marco solo lo que cambia la decisión.",
      ].join(" "),
      productIds: picks.slice(0, 1).map((p) => p.slug),
    };
  }

  let inferredFromRank = false;
  if (picks.length < 2) {
    const ranked = rankProducts(blob, { limit: 2 });
    if (ranked.length >= 2) {
      picks = ranked;
      inferredFromRank = true;
    }
  }

  if (picks.length < 2) {
    return {
      content: [
        "Puedo comparar, pero necesito estar seguro del par.",
        "Nombrá dos productos (ej. C920s y Brio) o decime “la primera y la segunda” de las que te sugerí.",
        "Si preferís, primero contame el uso y te dejo dos finalistas para contrastar.",
      ].join("\n\n"),
    };
  }

  const [a, b] = picks;

  // Par inferido sin que el usuario lo haya pedido con claridad → confirmar
  if (inferredFromRank && !isExplicitComparePhrase(text)) {
    return {
      content: [
        `Antes de contrastar a ciegas: ¿querés que compare ${a.name} y ${b.name}, o tenías otros dos en mente?`,
        "Si confirmás el par, te marco solo los puntos que cambian la decisión, no una ficha genérica.",
      ].join("\n\n"),
      productIds: [a.slug, b.slug],
    };
  }

  // Par claro pero sin necesidad → confirmar ángulo
  if (!needKnown) {
    const sameCat = a.category === b.category;
    return {
      content: [
        sameCat
          ? `Sí, puedo comparar ${a.name} y ${b.name}.`
          : `Sí, puedo contrastar ${a.name} y ${b.name} (categorías distintas: ${getCategoryName(a.category)} y ${getCategoryName(b.category)}).`,
        `Precio: ${formatMoney(a.price)} vs ${formatMoney(b.price)} (Δ ${formatMoney(Math.abs(a.price - b.price))}).`,
        "Para no darte un “cuál es mejor” genérico: ¿para qué lo vas a usar vos? (reuniones, estudio, gaming, edición…)",
        "Con eso te dejo los puntos que sí mueven la aguja en tu caso y una recomendación condicional.",
      ].join("\n\n"),
      productIds: [a.slug, b.slug],
    };
  }

  const needLabel =
    usage === "gaming"
      ? "gaming"
      : usage === "creator"
        ? "creación / edición"
        : usage === "business"
          ? "negocio"
          : usage === "office"
            ? "oficina / estudio"
            : signals.includes("design_2d") || signals.includes("video_edit")
              ? "diseño / video"
              : "tu uso";

  const points = compareDecisionPoints(a, b, usage, signals);
  const { winner, runner, why } = pickCompareWinner(a, b, usage);

  const vagueNote =
    isVagueComparePhrase(text) && fromContext.length >= 2
      ? `Asumo que querés contrastar las dos opciones del hilo (${a.name.split(" ").slice(0, 3).join(" ")} vs ${b.name.split(" ").slice(0, 3).join(" ")}). Si no era ese par, corregime.\n\n`
      : "";

  return {
    content: polishAdvisorContent(
      [
        vagueNote
          ? `${vagueNote}Para tu caso (${needLabel}), lo que decide entre estas dos:`
          : `Para tu caso (${needLabel}), lo que decide entre estas dos:`,
        points
          .slice(0, 3)
          .map((p) => `• ${p}`)
          .join("\n"),
        `Me quedo con ${winner.name} porque ${why}.`,
        `Elegí ${runner.name} solo si priorizás otro criterio (presupuesto, marca o una spec concreta).`,
      ].join("\n\n")
    ),
    productIds: [winner.slug, runner.slug],
  };
}

function needLabelForCrossSell(
  usage: UsageProfile | null,
  signals: SoftwareSignal[]
): string {
  if (usage === "gaming" || signals.includes("gaming_titles") || signals.includes("streaming")) {
    return "gaming / stream";
  }
  if (
    usage === "creator" ||
    signals.includes("design_2d") ||
    signals.includes("video_edit") ||
    signals.includes("3d_cad")
  ) {
    return "creación / edición";
  }
  if (usage === "business") return "negocio / mostrador";
  if (usage === "office" || signals.includes("office_suite") || signals.includes("browser_heavy")) {
    return "oficina / reuniones";
  }
  return "tu uso";
}

function handleComplement(text: string, ctx?: InspectorContext): InspectorReply {
  const blob = conversationText(text, ctx);
  const usage = resolveUsage(blob);
  const signals = detectSoftwareSignals(blob);
  const needKnown =
    Boolean(usage) || signals.length > 0 || hasLaptopPreferenceSignal(blob);

  const basePhrase = extractComplementBasePhrase(text);
  const fromPhrase = basePhrase ? resolveProductPhrase(basePhrase) : null;
  const mentioned = fromPhrase ? [fromPhrase] : findProductsInText(text);
  const base =
    mentioned[0] ??
    (ctx?.lastProductIds?.[0] ? getProductBySlug(ctx.lastProductIds[0]) : undefined);

  if (!base) {
    return {
      content: [
        "Puedo armarte venta cruzada con criterio, no un combo genérico.",
        "Indicame el equipo base (o elegí antes una recomendación) y contame para qué lo usás.",
        "Con eso te sugiero solo lo que suma a tu caso.",
      ].join("\n\n"),
    };
  }

  // Sin necesidad clara: confirmar el ángulo antes de empujar periféricos
  if (!needKnown) {
    return {
      content: [
        `Sí, puedo complementar ${base.name}.`,
        "Antes de tirarte un kit genérico: ¿el setup es más para reuniones/oficina, gaming, estudio o creación?",
        "Con ese ángulo te dejo 1–2 piezas que de verdad suman a tu necesidad (no RGB de relleno).",
      ].join("\n\n"),
      productIds: [base.slug],
    };
  }

  const usageHint: UsageProfile =
    usage ??
    (signals.includes("gaming_titles") || signals.includes("streaming")
      ? "gaming"
      : signals.includes("design_2d") ||
          signals.includes("video_edit") ||
          signals.includes("3d_cad")
        ? "creator"
        : "office");

  const recs = getProductRecommendations(base.slug, {
    catalog: getRuntimeProducts(),
    pairsWith: 2,
    similar: 0,
    usageHint,
  });
  const pairs = recs.pairsWith;

  if (pairs.length === 0) {
    return {
      content: [
        `Para ${needLabelForCrossSell(usageHint, signals)} con ${base.name}, no tengo un complemento fuerte en el catálogo actual.`,
        "Podemos mirar otra categoría afín o afinar qué te falta en el setup (imagen, audio, pantalla, control).",
      ].join("\n\n"),
      productIds: [base.slug],
    };
  }

  const label = needLabelForCrossSell(usageHint, signals);
  const bulletBlock = pairs
    .map((r) => `• ${r.product.name}: ${r.reason}`)
    .join("\n");

  return {
    content: polishAdvisorContent(
      [
        `Para tu caso (${label}), esto suma de verdad junto a ${base.name}:`,
        bulletBlock,
        "Si el presupuesto está justo, priorizá la pieza que tapa el hueco más grande de tu día a día.",
      ].join("\n\n")
    ),
    productIds: [base.slug, ...pairs.map((r) => r.product.slug)],
  };
}

function handleBudget(text: string): InspectorReply {
  const budget = extractBudget(text);
  const category = detectCategory(text);
  const usage = detectUsage(text);

  if (budget == null) {
    return {
      content: polishAdvisorContent(
        "Decime un tope en COP (por ejemplo “hasta 500 mil” o “4 millones”) y para qué lo usás. Con eso filtro sin sobredimensionar."
      ),
    };
  }

  const within = rankProducts(text, { category, usage, budget, limit: 3 }).filter(
    (p) => p.price <= budget * 1.05
  );

  if (within.length === 0) {
    const cheapest = [...(category ? getProductsByCategory(category) : getRuntimeProducts())].sort(
      (a, b) => a.price - b.price
    )[0];

    return {
      content: [
        `Con ${formatMoney(budget)}${category ? ` en ${getCategoryName(category)}` : ""} no hay un match limpio en el catálogo actual.`,
        cheapest
          ? `La entrada más accesible del rango es ${cheapest.name} (${formatMoney(cheapest.price)}). Si podés estirar el presupuesto o cambiamos de categoría, lo revisamos.`
          : "Probá otra categoría o un tope más amplio.",
      ].join("\n\n"),
      productIds: cheapest ? [cheapest.slug] : undefined,
    };
  }

  const scope = [
    `tope ${formatMoney(budget)}`,
    category ? getCategoryName(category) : null,
    usage ? `uso ${usage}` : null,
  ]
    .filter(Boolean)
    .join(", ");

  return replyWithProducts(
    `Con ${scope}, esto tiene sentido:`,
    within,
    "No te empujo al más caro: son las opciones que mejor calzan con ese techo."
  );
}

function categoryBrowseIntro(
  category: ProductCategory,
  picked: Product[],
  usage: UsageProfile | null,
  text = ""
): string {
  const name = getCategoryName(category);
  const count = picked.length;

  const openers: Record<string, string> = {
    portatiles:
      usage === "gaming"
        ? "Para portátil gamer priorizo GPU dedicada y pantalla que aguante el juego, no solo la marca."
        : usage === "business"
          ? "Para un local o mostrador miro RAM, fiabilidad y que no pagues gráfica dedicada: caja, WhatsApp e inventario pesan más que el marketing."
          : usage === "office" || usage === "creator"
          ? "En portátiles miro autonomía, peso y potencia según tu uso diario, no el SKU más caro."
          : "En portátiles el criterio es: uso real primero, especificaciones después. Nunca te voy a mostrar una batería o un cargador como si fueran el equipo.",
    tablets:
      "En tablets miro tamaño de pantalla, uso (estudio, notas, multimedia) y si necesitás teclado o lápiz; no empujo el modelo más caro.",
    monitores:
      "En monitores miro tamaño, resolución y si es ultrawide/panorámico para tu uso (código, diseño, gaming). No te empujo RAM ni CPU del PC.",
    webcams:
      "En cámaras para PC, 1080p suele sobrar para Zoom o Meet. 4K solo si grabás o la imagen es parte del trabajo.",
    mouses:
      "Mouse de productividad y mouse gamer no son la misma compra. Te muestro lo disponible según perfil.",
    audio:
      "En audio miro micrófono y comodidad antes que luces. Te dejo opciones del catálogo con ese filtro.",
    componentes:
      "En componentes (GPU o fuente) la compatibilidad manda: wattage real y espacio en el gabinete antes del marketing.",
    impresion:
      "Impresión POS o térmica es para mostrador, no multifunción de casa. Confirmemos el uso del local.",
  };

  const lines = [
    wantsRefurbished(text)
      ? `De momento solo manejamos equipos nuevos. Te dejo lo más sólido en ${name.toLowerCase()} para tu caso.`
      : `Buscás ${name.toLowerCase()}. ${openers[category] ?? "Filtro por uso y presupuesto con lo que hay en catálogo."}`,
    count === 1
      ? "Hay una opción clara abajo, en tarjeta."
      : `Abajo te dejo ${count} opciones en tarjeta para que compares sin leer una ficha entera.`,
  ].filter(Boolean);

  return lines.join("\n\n");
}

function handleCategoryOrSetup(text: string, ctx?: InspectorContext): InspectorReply {
  const blob = conversationText(text, ctx);
  const spareQuery = requestedSpareKind(text) ? text : requestedSpareKind(blob) ? blob : null;
  if (spareQuery) {
    const fitted = productsFittingQuery(getRuntimeProducts(), spareQuery);
    if (fitted.length === 0) {
      return { content: specificUnavailableCopy(spareQuery) };
    }
    return replyWithProducts(
      spareMatchIntro(Math.min(fitted.length, 4)),
      fitted.slice(0, 4),
      "Si el conector o la punta no coinciden con tu equipo, decime el modelo y lo revisamos."
    );
  }
  const focused = resolveFocusedProduct({
    latestUserText: text,
    conversationBlob: blob,
    lastProductIds: ctx?.lastProductIds,
  });
  if (
    focused &&
    (isProductSpecQuestion(text) ||
      isProductDeicticFollowUp(text) ||
      resolveMentionedProducts(text, { limit: 1 }).length === 1 ||
      (isShortRecommendationRejection(text) &&
        lastProductIdsConflictWithFocus(ctx?.lastProductIds, focused)))
  ) {
    return handleFocusedProductTurn(focused, text, ctx, {
      rejected: isShortRecommendationRejection(text),
    });
  }
  const category = detectCategory(blob) ?? detectCategory(text);
  const usage = resolveUsage(blob);
  const budget = extractBudget(blob);
  const shopping = isShoppingQuery(text) || isShoppingQuery(blob);
  const simpleBrowse = Boolean(category && shopping && !budget && !hasLaptopPreferenceSignal(blob));

  // Alta consideración: discovery consultivo antes de tirar inventario
  if (
    (category === "portatiles" ||
      category === "tablets" ||
      category === "monitores" ||
      detectCategory(text) === "portatiles" ||
      detectCategory(text) === "tablets" ||
      detectCategory(text) === "monitores") &&
    needsConsultativeIntake(text, ctx)
  ) {
    return consultativeIntakeReply(category ?? detectCategory(text));
  }

  const resolvedCat = category ?? detectCategory(text);
  if (
    (resolvedCat === "portatiles" ||
      resolvedCat === "tablets" ||
      resolvedCat === "monitores") &&
    hasLaptopPreferenceSignal(blob) &&
    extractBudget(blob) == null &&
    !detectBudgetDeclinedLocal(blob) &&
    !detectBudgetDeclinedLocal(text) &&
    !includesAny(normalize(blob), [
      "mostrar todos",
      "mostrame todos",
      "todas las opciones",
      "pasame opciones",
      "mostrame opciones",
    ])
  ) {
    return softBudgetAskReply(resolvedCat);
  }

  // Cliente declinó tope: recomendar en la categoría del hilo (no inventar RAM/CPU).
  if (
    resolvedCat &&
    (detectBudgetDeclinedLocal(blob) || detectBudgetDeclinedLocal(text)) &&
    extractBudget(blob) == null
  ) {
    return softRecommendWithoutBudget(resolvedCat, blob);
  }

  if (category === "portatiles" && hasLaptopPreferenceSignal(blob)) {
    return handleLaptopAdvisory(blob);
  }

  // Demo scenarios from advisorMock stay opt-in, never leak mock budgets
  // Evita filtrar presupuestos literales (p. ej. "<$400K") en respuestas al cliente.
  if (!simpleBrowse && process.env.INSPECTOR_DEMO_SCENARIOS === "1") {
    const scenario = matchScenario(blob);
    if (scenario) {
      const advice = [...scenario.messages].reverse().find((m) => m.role === "advisor");
      if (advice) {
        const ids = advice.productIds ?? [];
        const picked = ids
          .map((id) => getProductBySlug(id))
          .filter((p): p is Product => !!p)
          .slice(0, 4);

        return replyWithProducts(
          advice.content,
          picked,
          scenario.context
            ? `Contexto que asumo: ${scenario.context.uso}, ${scenario.context.presupuesto}, prioridad ${scenario.context.prioridad}. Si no calza, corregime.`
            : undefined
        );
      }
    }
  }

  if (category) {
    let pool = getProductsByCategory(category);
    if (category === "portatiles") pool = pool.filter(isCompleteLaptop);
    if (usage) {
      const usageFiltered = pool.filter((p) => p.usageProfile === usage);
      if (usageFiltered.length > 0) pool = usageFiltered;
    }
    if (budget != null) {
      const under = pool.filter((p) => p.price <= budget * 1.05);
      if (under.length > 0) pool = under;
    }

    const ranked =
      pool.length > 0
        ? [...pool].sort((a, b) => {
            const va = a.variant === "recommended" ? 2 : a.variant === "anchor" ? 1 : 0;
            const vb = b.variant === "recommended" ? 2 : b.variant === "anchor" ? 1 : 0;
            if (vb !== va) return vb - va;
            return a.price - b.price;
          })
        : rankProducts(blob, { category, usage, budget, limit: 4 });

    const picked = ranked.slice(0, 4);

    if (picked.length === 0) {
      return {
        content: `En ${getCategoryName(category)} no hay stock en el catálogo actual. Probá otra categoría o contame el uso y el presupuesto.`,
      };
    }

    const closing = usage
      ? "Si querés, afinamos por presupuesto o comparamos dos opciones."
      : "Para afinar: ¿gaming, oficina, creación o negocio? También podés darme un tope en COP.";

    return replyWithProducts(categoryBrowseIntro(category, picked, usage, blob), picked, closing);
  }

  // Continuación: respondió uso/software sin repetir “portátil”
  if (
    hasLaptopPreferenceSignal(text) &&
    (detectCategory(conversationText("", ctx)) === "portatiles" ||
      includesAny(normalize(conversationText("", ctx)), ["portatil", "laptop", "notebook", "computador"]))
  ) {
    return handleLaptopAdvisory(blob);
  }

  const ranked = rankProducts(blob, { usage, budget, limit: 4 });

  if (ranked.length === 0) {
    return {
      content:
        "Decime qué buscás con claridad: por ejemplo “busco un portátil”, “busco una cámara”, “busco un monitor”, “necesito un mouse” o “quiero audífonos”.",
    };
  }

  return replyWithProducts(
    "Con lo que me contaste, estas son las opciones más sólidas del catálogo:",
    ranked,
    "Si era otra categoría, escribilo directo: portátil, monitor, cámara, mouse, audio…"
  );
}

function handleFallback(text: string, ctx?: InspectorContext): InspectorReply {
  const blob = conversationText(text, ctx);
  const category = detectCategory(blob) ?? detectCategory(text);

  // Continuación del hilo: nunca inventar catálogo genérico si ya hay categoría.
  if (category) {
    return handleCategoryOrSetup(text, ctx);
  }

  const hits = findProductsInText(text);
  if (hits.length === 1) return handleProductDetail(hits, ctx);
  if (hits.length > 1) return handleCompare(text, ctx);

  return {
    content: polishAdvisorContent(
      [
        "Para filtrar bien necesito anclar la categoría.",
        "Decime qué buscás (por ejemplo monitor, portátil, tablet, webcam, mouse o audio) y para qué lo usás.",
      ].join("\n\n")
    ),
  };
}

/**
 * Punto de entrada: responde como el Inspector usando solo datos del catálogo seed.
 */
export function adviseAsInspector(
  userText: string,
  context: InspectorContext = {}
): InspectorReply {
  const reply = adviseAsInspectorInner(userText, context);
  return {
    content: polishAdvisorContent(reply.content),
    productIds: reply.productIds,
  };
}

function adviseAsInspectorInner(
  userText: string,
  context: InspectorContext = {}
): InspectorReply {
  const text = userText.trim();
  if (!text) {
    return {
      content:
        "Escribí cuando quieras. Contame qué buscás y para qué lo usás. Yo filtro con criterio.",
    };
  }

  const intent = detectIntent(text);
  if (
    intent === "greet" ||
    intent === "thanks" ||
    intent === "help" ||
    intent === "contact" ||
    intent === "store" ||
    intent === "catalog"
  ) {
    // Social/meta: no interceptar con ficha.
  } else {
    const blob = conversationText(text, context);
    const focused = resolveFocusedProduct({
      latestUserText: text,
      conversationBlob: blob,
      lastProductIds: context.lastProductIds,
    });
    const namedNow = resolveMentionedProducts(text, { limit: 2 });
    const skipFocus =
      Boolean(requestedSpareKind(text)) ||
      (intent === "compare" &&
        (isExplicitComparePhrase(text) ||
          (isVagueComparePhrase(text) && (context.lastProductIds?.length ?? 0) >= 2)));

    if (!skipFocus && focused && isShortRecommendationRejection(text)) {
      const lastIds = context.lastProductIds ?? [];
      const offTopicCards =
        lastIds.length > 0 &&
        (lastProductIdsConflictWithFocus(lastIds, focused) ||
          !lastIds.includes(focused.slug));
      if (offTopicCards) {
        return handleFocusedProductTurn(focused, text, context, {
          rejected: true,
        });
      }
    }
    if (
      !skipFocus &&
      focused &&
      (isProductSpecQuestion(text) ||
        isProductDeicticFollowUp(text) ||
        namedNow.length === 1)
    ) {
      return handleFocusedProductTurn(focused, text, context);
    }
  }

  const productHits = findProductsInText(text, { allowBroadSearch: !detectCategory(text) });

  switch (intent) {
    case "greet":
      return handleGreet();
    case "thanks":
      return handleThanks();
    case "contact":
    case "store":
      return handleContactOrStore(text, context);
    case "help":
      return handleHelp();
    case "catalog":
      return handleCatalog();
    case "compare":
      return handleCompare(text, context);
    case "complement":
      return handleComplement(text, context);
    case "budget": {
      const blob = conversationText(text, context);
      if (
        detectCategory(blob) === "portatiles" ||
        detectCategory(blob) === "tablets" ||
        detectCategory(blob) === "monitores" ||
        includesAny(normalize(blob), [
          "portatil",
          "laptop",
          "notebook",
          "computador",
          "tablet",
          "ipad",
          "monitor",
        ])
      ) {
        if (needsConsultativeIntake(text, context)) {
          return consultativeIntakeReply(
            detectCategory(blob) ?? detectCategory(text)
          );
        }
        if (
          detectCategory(blob) === "portatiles" ||
          includesAny(normalize(blob), ["portatil", "laptop", "notebook", "computador"])
        ) {
          return handleLaptopAdvisory(blob);
        }
      }
      return handleBudget(text);
    }
    case "product":
      if (productHits.length === 1) return handleProductDetail(productHits, context);
      if (productHits.length > 1) return handleCompare(text, context);
      return handleCategoryOrSetup(text, context);
    case "category":
    case "setup":
      return handleCategoryOrSetup(text, context);
    default: {
      // Continuación del hilo (uso, presupuesto, corrección) con categoría en historial
      const blob = conversationText(text, context);
      const histCat = detectCategory(blob) ?? detectCategory(text);
      if (
        histCat ||
        detectBudgetDeclinedLocal(text) ||
        includesAny(normalize(blob), [
          "portatil",
          "laptop",
          "notebook",
          "computador",
          "monitor",
          "tablet",
          "ipad",
        ])
      ) {
        return handleCategoryOrSetup(text, context);
      }
      return handleFallback(text, context);
    }
  }
}
