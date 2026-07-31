/**
 * Motor local del Inspector — fallback cuando OpenAI no está disponible.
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
import { getProductRecommendations } from "@/lib/productRelations";
import { getCategoryName } from "@/lib/categoryUtils";
import { formatMoney } from "@/lib/formatMoney";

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

/** Distancia de Levenshtein acotada — typos frecuentes (“protatil”). */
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

/** Extrae presupuesto aproximado en COP desde lenguaje natural. */
export function extractBudget(text: string): number | null {
  const t = normalize(text);

  const millionMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(millones|millon|mills?|m)\b/);
  if (millionMatch) {
    const n = Number(millionMatch[1].replace(",", "."));
    if (!Number.isNaN(n)) return Math.round(n * 1_000_000);
  }

  const milMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(mil|k)\b/);
  if (milMatch) {
    const n = Number(milMatch[1].replace(",", "."));
    if (!Number.isNaN(n)) return Math.round(n * 1_000);
  }

  const currencyMatch = t.match(/\$?\s*(\d{1,3}(?:[.\s]\d{3})+|\d{4,})/);
  if (currencyMatch) {
    const n = Number(currencyMatch[1].replace(/[.\s]/g, ""));
    if (!Number.isNaN(n) && n >= 50_000) return n;
  }

  return null;
}

const CATEGORY_ALIASES: Record<ProductCategory, string[]> = {
  reacondicionados: [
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
  if (fuzzyIncludes(t, ["negocio", "comercio", "tienda", "facturacion", "local"])) return "business";
  if (includesAny(t, [" pos ", "pos "]) || t.endsWith(" pos") || t.startsWith("pos ")) return "business";
  if (fuzzyIncludes(t, ["programar", "desarroll", "codigo", "visual studio", "vscode"])) return "office";
  return null;
}

/** Señales de software / tareas concretas (para asesorar portátiles con más profundidad). */
function detectSoftwareSignals(text: string): SoftwareSignal[] {
  const t = normalize(text);
  const signals: SoftwareSignal[] = [];

  if (includesAny(t, ["excel", "word", "powerpoint", "office", "google docs", "sheets", "teams", "outlook"]))
    signals.push("office_suite");
  if (includesAny(t, ["chrome", "navegador", "muchas pestanas", "muchas pestañas", "zoom", "meet", "whatsapp web"]))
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
    "pantalla",
    "ram ",
    "16gb",
    "32gb",
    "dedicada",
  ]);
}

function needsLaptopIntake(text: string, ctx?: InspectorContext): boolean {
  const blob = conversationText(text, ctx);
  const category = detectCategory(blob) ?? detectCategory(text);
  if (category !== "portatiles") return false;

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
    ])
  )
    return false;

  return true;
}

function laptopIntakeReply(): InspectorReply {
  return {
    content: [
      "Perfecto: portátil. Antes de mostrarte opciones del catálogo necesito tu perfil de uso. Así filtro de verdad y no te tiro toda la lista.",
      "Contame esto (puede ser en un solo mensaje):",
      "1. ¿Para qué lo vas a usar principalmente?\n   Oficina / estudio, diseño o edición, gaming, negocio u otro.",
      "2. ¿Hay programas o tareas que uses mucho?\n   Ej.: Excel y Chrome, Illustrator y Figma, Premiere, AutoCAD, Fortnite, programación…",
      "3. (Opcional) Presupuesto aproximado en COP y si lo movés todos los días o queda en un puesto fijo.",
      "Con eso te dejo 3 o 4 opciones concretas, con el porqué de cada una.",
    ].join("\n\n"),
  };
}

function describeLaptopFit(
  p: Product,
  usage: UsageProfile | null,
  signals: SoftwareSignal[]
): string {
  const specs = p.specsHighlight.slice(0, 3).join(" · ");
  const bits: string[] = [];

  if (p.filterSpecs.ramGb) bits.push(`${p.filterSpecs.ramGb} GB RAM`);
  if (p.filterSpecs.dedicatedGpu) bits.push("GPU dedicada");
  else if (p.category === "portatiles") bits.push("gráficos integrados");
  if (p.filterSpecs.screenInches) bits.push(`${p.filterSpecs.screenInches}"`);
  if (p.filterSpecs.screenHz && p.filterSpecs.screenHz >= 120) bits.push(`${p.filterSpecs.screenHz} Hz`);

  const tech = bits.length > 0 ? bits.join(" · ") : specs;

  let why = p.verdict;
  if (usage === "creator" && (signals.includes("design_2d") || signals.includes("video_edit"))) {
    why =
      p.filterSpecs.ramGb && p.filterSpecs.ramGb >= 16
        ? `${why} Buena base de RAM para creativos; evitás cambiar en el corto plazo.`
        : why;
  }
  if (usage === "gaming" && p.filterSpecs.dedicatedGpu) {
    why = `${why} Encaja con gaming porque trae GPU dedicada, no solo “estilo gamer”.`;
  }
  if (usage === "office" && !p.filterSpecs.dedicatedGpu) {
    why = `${why} Para ofimática y meetings no pagás de más por GPU dedicada.`;
  }

  const shortWhy = why.length > 180 ? `${why.slice(0, 177)}…` : why;
  return `${p.name}\n${formatMoney(p.price)} · ${tech}\n${shortWhy}`;
}

function detectCategory(text: string): ProductCategory | null {
  const t = normalize(text);

  // Orden: más específico primero (reacondicionados/tablets antes que portátiles genéricos)
  const order: ProductCategory[] = [
    "reacondicionados",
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
    if (fuzzyIncludes(t, aliases, 1)) return cat;
    // Typos de 2 letras en palabras largas (ej. “protatil”)
    if (fuzzyIncludes(t, aliases.filter((a) => a.length >= 6), 2)) return cat;
  }

  // “pc” solo / escritorio → componentes si habla de upgrade; si no, no forzar
  if (/\bpc\b/.test(t) && includesAny(t, ["armar", "upgrade", "mejorar", "escritorio"])) {
    return "componentes";
  }

  return null;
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
  const t = normalize(text);
  const hits: Product[] = [];

  const distinctive = [
    "helios",
    "ultragear",
    "c920",
    "brio",
    "g332",
    "m190",
    "centrophorus",
    "kubite",
    "unitec",
    "1650",
    "550w",
    "650w",
    "termica",
    "predator",
    "logitech",
    "tuf",
    "c270",
    "g203",
    "h390",
    "3050",
    "27mp400",
    "asus",
  ];

  for (const p of getRuntimeProducts()) {
    if (distinctive.some((d) => t.includes(d) && normalize(p.slug + " " + p.name).includes(d))) {
      hits.push(p);
    }
  }

  // Solo búsqueda amplia cuando no es una consulta de categoría (“busco monitor”)
  if (opts.allowBroadSearch !== false && !detectCategory(t) && t.split(" ").length <= 4) {
    const searched = searchProducts(text).filter((p) => !hits.some((h) => h.slug === p.slug));
    hits.push(...searched);
  }

  return hits.filter((p, i, arr) => arr.findIndex((x) => x.slug === p.slug) === i);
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
    signals?: SoftwareSignal[];
  }
): number {
  const t = opts.text;
  const signals = opts.signals ?? [];
  let score = 0;

  if (opts.category && product.category === opts.category) score += 46;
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

  if (opts.budget != null) {
    if (product.price <= opts.budget) score += 28;
    else if (product.price <= opts.budget * 1.12) score += 10;
    else score -= 40;

    if (product.price <= opts.budget) {
      score += Math.round((product.price / opts.budget) * 8);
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
  const budget = opts?.budget ?? extractBudget(text);
  const limit = opts?.limit ?? 4;

  let pool = getRuntimeProducts();
  if (category) pool = getProductsByCategory(category);
  if (pool.length === 0) pool = getRuntimeProducts();

  return [...pool]
    .map((p) => ({
      p,
      s: scoreProduct(p, { text: normalize(text), category, usage, budget, signals }),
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

function describeProductLine(p: Product): string {
  const specs = p.specsHighlight.slice(0, 2).join(", ");
  const specBit = specs ? ` Specs: ${specs}.` : "";
  return `${p.name}\n${formatMoney(p.price)}.${specBit}`;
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
      content:
        "Con esa información no encuentro una opción clara en el catálogo. Indicame categoría (portátil, monitor, cámara), uso y presupuesto en COP para filtrar con criterio.",
    };
  }

  const productBlocks = picked.map((p, i) => {
    if (opts?.detailed && p.category === "portatiles") {
      return `${i + 1}. ${describeLaptopFit(p, opts.usage ?? null, opts.signals ?? [])}`;
    }
    const why = p.verdict.length > 140 ? `${p.verdict.slice(0, 137)}…` : p.verdict;
    return `${describeProductLine(p)}\n${why}`;
  });

  const parts = [intro, ...productBlocks];
  parts.push(
    closing ?? "Si querés, comparamos dos opciones o afinamos el presupuesto."
  );

  return {
    content: parts.join("\n\n"),
    productIds: picked.map((p) => p.slug),
  };
}

function profileSummaryLabel(
  usage: UsageProfile | null,
  signals: SoftwareSignal[],
  budget: number | null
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
    budget != null ? `tope ~${formatMoney(budget)}` : null,
  ].filter(Boolean);

  return parts.join(" · ") || "preferencias que me compartiste";
}

function handleLaptopAdvisory(blob: string): InspectorReply {
  const signals = detectSoftwareSignals(blob);
  const usage = resolveUsage(blob);
  const budget = extractBudget(blob);

  let pool = getProductsByCategory("portatiles");
  if (usage) {
    const filtered = pool.filter((p) => p.usageProfile === usage);
    // Solo endurecer el filtro si hay masa crítica; si no, ranking por score
    if (filtered.length >= 3) pool = filtered;
  }
  if (budget != null) {
    const under = pool.filter((p) => p.price <= budget * 1.08);
    if (under.length >= 2) pool = under;
  }

  const ranked = [...pool]
    .map((p) => ({
      p,
      s: scoreProduct(p, {
        text: normalize(blob),
        category: "portatiles",
        usage,
        budget,
        signals,
      }),
    }))
    .sort((a, b) => b.s - a.s || a.p.price - b.p.price)
    .map((x) => x.p);

  const picked = ranked.slice(0, 4);

  if (picked.length === 0) {
    return {
      content:
        "Con ese perfil no encuentro un portátil claro en el catálogo actual. Contame si podés subir el presupuesto o si priorizás movilidad vs potencia.",
    };
  }

  const profile = profileSummaryLabel(usage, signals, budget);
  const intro = [
    `Con tu perfil (${profile}) filtré el catálogo y me quedo con ${picked.length} opciones. No te listo todo el inventario: solo lo que mejor calza.`,
    usage === "creator" || signals.includes("video_edit") || signals.includes("3d_cad")
      ? "Prioricé RAM suficiente y, cuando aplica, GPU dedicada para que el equipo no se quede corto en 12–18 meses."
      : usage === "gaming"
        ? "Prioricé GPU dedicada y pantallas que acompañen el juego. Evité “look gamer” sin potencia real."
        : usage === "office" || usage === "business"
          ? "Prioricé equilibrio de precio, confort diario y evitar pagar GPU dedicada si no la necesitás."
          : "Ordené por certeza de uso y relación precio/especificaciones.",
  ].join("\n\n");

  return replyWithProducts(
    intro,
    picked,
    "Si querés, comparamos dos de estas en detalle o ajustamos por presupuesto / peso / pantallas.",
    { usage, signals, detailed: true }
  );
}

function handleGreet(): InspectorReply {
  return {
    content:
      "Hola. Soy el Inspector de Gadget Technology.\n\nTe oriento con el catálogo de la tienda según tu uso, presupuesto y compatibilidad. Sin presión de venta.\n\n¿Qué equipo buscás y para qué lo necesitás?",
  };
}

function handleThanks(): InspectorReply {
  return {
    content:
      "Cuando quieras seguimos. Si ya tenés una opción en mente, pedime comparar o el nombre del producto y lo revisamos con criterio.",
  };
}

function handleHelp(): InspectorReply {
  const cats = getRuntimeCategories().map((c) => c.name).join(", ");
  return {
    content: [
      "Puedo ayudarte con esto:",
      "",
      "1. Elegir por uso (gaming, oficina, creación, negocio)",
      "2. Filtrar por presupuesto en COP",
      "3. Comparar opciones del catálogo",
      "4. Armar combos compatibles",
      "",
      `Categorías disponibles: ${cats}.`,
      "",
      "Ejemplo: «webcam para home office hasta 400 mil» o «GPU para mejorar mi PC».",
    ].join("\n"),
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

function handleProductDetail(hits: Product[]): InspectorReply {
  const p = hits[0];
  const recs = getProductRecommendations(p.slug, {
    catalog: getRuntimeProducts(),
    pairsWith: 2,
    similar: 2,
  });
  const pairs = recs.pairsWith.slice(0, 2).map((r) => r.product);
  const similar = recs.similar.slice(0, 2).map((r) => r.product);

  const parts = [
    p.name,
    `Precio de referencia: ${formatMoney(p.price)}.`,
    p.verdict,
  ];

  if (p.specsHighlight.length) {
    parts.push(`Especificaciones: ${p.specsHighlight.join(" · ")}.`);
  }

  const extras = [...pairs, ...similar].filter(
    (x, i, arr) => arr.findIndex((y) => y.slug === x.slug) === i && x.slug !== p.slug
  );

  if (extras.length) {
    parts.push("Para complementar o contrastar:");
    for (const e of extras.slice(0, 2)) {
      parts.push(describeProductLine(e));
    }
  }

  return {
    content: parts.join("\n\n"),
    productIds: [p.slug, ...extras.slice(0, 2).map((e) => e.slug)],
  };
}

function handleCompare(text: string, ctx?: InspectorContext): InspectorReply {
  let picks = findProductsInText(text);
  if (picks.length < 2 && ctx?.lastProductIds?.length) {
    picks = [
      ...picks,
      ...ctx.lastProductIds
        .map((id) => getProductBySlug(id))
        .filter((p): p is Product => !!p),
    ];
  }

  picks = picks.filter((p, i, arr) => arr.findIndex((x) => x.slug === p.slug) === i);

  if (picks.length < 2) {
    const ranked = rankProducts(text, { limit: 2 });
    if (ranked.length >= 2) picks = ranked;
  }

  if (picks.length < 2) {
    return {
      content:
        "Para comparar necesito al menos dos referencias. Nombrá productos (por ejemplo C920s y Brio) o pedime primero opciones de una categoría.",
    };
  }

  const [a, b] = picks;
  const cheaper = a.price <= b.price ? a : b;
  const pricier = a.price > b.price ? a : b;
  const sameCat = a.category === b.category;
  const cheaperLabel = cheaper.name.split(" ").slice(0, 4).join(" ");
  const pricierLabel = pricier.name.split(" ").slice(0, 3).join(" ");

  const intro = sameCat
    ? `Comparo ${a.name} y ${b.name} (${getCategoryName(a.category)}).`
    : `${a.name} y ${b.name} son categorías distintas (${getCategoryName(a.category)} y ${getCategoryName(b.category)}). Igual te dejo el contraste.`;

  const verdict =
    pricier.certainty === "alto" && cheaper.certainty !== "alto"
      ? `Si el uso lo justifica, ${pricierLabel} aporta más certeza. Si el presupuesto manda, ${cheaperLabel} es la lectura responsable.`
      : `Elegí según prioridad: si manda el presupuesto, ${cheaperLabel}; si manda el uso diario, priorizá el perfil que mejor calce.`;

  return {
    content: [
      intro,
      `${a.name}\n${formatMoney(a.price)}. ${a.certaintyProfile}.\n${a.verdict}`,
      `${b.name}\n${formatMoney(b.price)}. ${b.certaintyProfile}.\n${b.verdict}`,
      `Diferencia de precio: ${formatMoney(Math.abs(a.price - b.price))}. Opción más accesible: ${cheaperLabel}.`,
      verdict,
    ].join("\n\n"),
    productIds: [a.slug, b.slug],
  };
}

function handleComplement(text: string, ctx?: InspectorContext): InspectorReply {
  const mentioned = findProductsInText(text);
  const base =
    mentioned[0] ??
    (ctx?.lastProductIds?.[0] ? getProductBySlug(ctx.lastProductIds[0]) : undefined) ??
    rankProducts(text, { limit: 1 })[0];

  if (!base) {
    return {
      content:
        "Indicame el equipo base (o pedime primero una recomendación) y te armo complementos compatibles del catálogo.",
    };
  }

  const recs = getProductRecommendations(base.slug, {
    catalog: getRuntimeProducts(),
    pairsWith: 3,
    similar: 0,
  });
  const pairs = recs.pairsWith.map((r) => r.product);

  if (pairs.length === 0) {
    return {
      content: `${base.name} no tiene pares curados fuertes en el catálogo actual. Podés ampliar por categoría afín o pedir otra opción ancla.`,
      productIds: [base.slug],
    };
  }

  const lines = [
    `Para complementar ${base.name}:`,
    "",
    ...recs.pairsWith.slice(0, 3).map((r) => `${describeProductLine(r.product)}\n${r.reason}`),
  ];

  return {
    content: lines.join("\n\n"),
    productIds: [base.slug, ...pairs.slice(0, 3).map((p) => p.slug)],
  };
}

function handleBudget(text: string): InspectorReply {
  const budget = extractBudget(text);
  const category = detectCategory(text);
  const usage = detectUsage(text);

  if (budget == null) {
    return {
      content:
        "Indicame un tope en COP (por ejemplo «hasta 500 mil» o «4 millones») y el uso. Con eso filtro sin sobredimensionar.",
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
  usage: UsageProfile | null
): string {
  const meta = getRuntimeCategories().find((c) => c.slug === category);
  const name = getCategoryName(category);
  const count = picked.length;

  const openers: Record<ProductCategory, string> = {
    portatiles:
      usage === "gaming"
        ? "Para portátil gamer priorizo GPU dedicada y pantalla que aguante el juego, no solo la marca."
        : usage === "office" || usage === "creator"
          ? "En portátiles miro autonomía, peso y potencia según tu uso diario, no el SKU más caro."
          : "En portátiles el criterio es: uso real primero, especificaciones después.",
    reacondicionados:
      "En reacondicionados (computadores de segunda en muy buen estado) priorizo estado revisado, specs reales y precio justo — sin venderlos como nuevos.",
    tablets:
      "En tablets miro tamaño de pantalla, uso (estudio, notas, multimedia) y si necesitás teclado o lápiz; no empujo el modelo más caro.",
    monitores:
      "En monitores pregunto qué GPU (o equipo) va a moverlos. Más hertz sin potencia es gasto adelantado.",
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
    `Buscás ${name.toLowerCase()}. ${openers[category]}`,
    meta?.insight ? `Criterio de categoría: ${meta.insight}` : null,
    count === 1
      ? "En el catálogo actual hay una opción clara:"
      : `Estas son las ${count} opciones que tengo ahora:`,
  ].filter(Boolean);

  return lines.join("\n\n");
}

function handleCategoryOrSetup(text: string, ctx?: InspectorContext): InspectorReply {
  const blob = conversationText(text, ctx);
  const category = detectCategory(blob) ?? detectCategory(text);
  const usage = resolveUsage(blob);
  const budget = extractBudget(blob);
  const shopping = isShoppingQuery(text) || isShoppingQuery(blob);
  const simpleBrowse = Boolean(category && shopping && !budget && !hasLaptopPreferenceSignal(blob));

  // Portátiles: intake obligatorio antes de tirar el inventario
  if ((category === "portatiles" || detectCategory(text) === "portatiles") && needsLaptopIntake(text, ctx)) {
    return laptopIntakeReply();
  }

  if (category === "portatiles" && hasLaptopPreferenceSignal(blob)) {
    return handleLaptopAdvisory(blob);
  }

  // Demo scenarios from advisorMock stay opt-in — never leak mock budgets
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

    return replyWithProducts(categoryBrowseIntro(category, picked, usage), picked, closing);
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
  const hits = findProductsInText(text);
  if (hits.length === 1) return handleProductDetail(hits);
  if (hits.length > 1) return handleCompare(text, ctx);

  const ranked = rankProducts(text, { limit: 2 });
  if (ranked.length > 0) {
    return replyWithProducts(
      "Interpreté tu consulta sobre el catálogo. Esto es lo más cercano con criterio:",
      ranked,
      "Si no es lo que buscabas, precisá categoría + uso + presupuesto."
    );
  }

  return {
    content: [
      "Necesito un poco más de información para asesorar bien.",
      "Indicá: 1) qué buscás, 2) para qué lo usás, 3) presupuesto aproximado en COP.",
      "Trabajo el catálogo completo: portátiles, monitores, componentes, webcams, audio, mouses e impresión POS.",
    ].join("\n\n"),
  };
}

/**
 * Punto de entrada: responde como el Inspector usando solo datos del catálogo seed.
 */
export function adviseAsInspector(
  userText: string,
  context: InspectorContext = {}
): InspectorReply {
  const text = userText.trim();
  if (!text) {
    return {
      content:
        "Escribí tu consulta cuando quieras. Estoy para filtrar el catálogo con criterio.",
    };
  }

  const intent = detectIntent(text);
  const productHits = findProductsInText(text, { allowBroadSearch: !detectCategory(text) });

  switch (intent) {
    case "greet":
      return handleGreet();
    case "thanks":
      return handleThanks();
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
        includesAny(normalize(blob), ["portatil", "laptop", "notebook", "computador"])
      ) {
        if (needsLaptopIntake(text, context)) return laptopIntakeReply();
        return handleLaptopAdvisory(blob);
      }
      return handleBudget(text);
    }
    case "product":
      if (productHits.length === 1) return handleProductDetail(productHits);
      if (productHits.length > 1) return handleCompare(text, context);
      return handleCategoryOrSetup(text, context);
    case "category":
    case "setup":
      return handleCategoryOrSetup(text, context);
    default: {
      // Continuación del hilo (ej. “Figma e Illustrator”) con portátil en el historial
      const blob = conversationText(text, context);
      if (
        detectCategory(blob) === "portatiles" ||
        detectCategory(text) === "portatiles" ||
        includesAny(normalize(blob), ["portatil", "laptop", "notebook", "computador"])
      ) {
        return handleCategoryOrSetup(text, context);
      }
      return handleFallback(text, context);
    }
  }
}
