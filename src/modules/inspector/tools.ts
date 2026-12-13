/**
 * Typed READ-ONLY catalog tools for the Inspector orchestrator.
 * No writes, no payments, no side effects.
 */
import type { Product } from "@/data/products";
import {
  getRuntimeCategories,
  getRuntimeProductBySlug,
  getRuntimeProducts,
  getRuntimeProductsByCategory,
  getRuntimeSearchProducts,
} from "@/lib/catalog/runtime";
import { isCompleteLaptop } from "@/lib/catalog/productKind";
import {
  isSpecificAssortmentQuery,
  productsFittingQuery,
  requestedSpareKind,
} from "@/lib/inspectorCatalogFit";
import { extractBudgetRange } from "@/lib/inspectorBudget";
import {
  buildStorePoliciesBlock,
  compactProduct,
} from "@/lib/inspectorCatalogContext";
import { getProductRecommendations } from "@/lib/productRelations";
import type { UsageProfile } from "@/data/products";
import {
  assessDiscovery,
  detectCategoryHint,
  formatDiscoveryForPrompt,
  type DiscoveryAssessment,
} from "@/modules/inspector/discovery";
import {
  formatSlotsForPrompt,
  inferConversationSlots,
} from "@/modules/inspector/conversationSlots";

function inferUsageHint(blob: string): UsageProfile | null {
  const t = blob
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (/(gaming|gamer|jugar|juego|valorant|fortnite|stream)/.test(t)) return "gaming";
  if (/(premiere|photoshop|figma|edicion|diseño|diseno|blender|crear|creator)/.test(t)) {
    return "creator";
  }
  if (/(negocio|tienda|comercio|factur|pos\b)/.test(t)) return "business";
  if (
    /(oficina|excel|word|zoom|reunion|home office|estudio|estudiar|trabajo|programar|programacion|desarroll|software|office)/.test(
      t
    )
  ) {
    return "office";
  }
  return null;
}

/** Short searchable tokens. never pass the full conversation as a substring. */
function searchNeedles(blob: string, lockedCategory: string | null): string[] {
  const t = blob
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, " ");
  const category = lockedCategory ?? detectCategoryHint(blob);
  const needles = new Set<string>();
  if (category === "portatiles") {
    needles.add("portatil");
    needles.add("laptop");
    needles.add("notebook");
  } else if (category === "monitores") {
    needles.add("monitor");
    if (/panoram|ultrawide|ultra.?wide/.test(t)) {
      needles.add("ultrawide");
      needles.add("panoramico");
    }
  } else if (category) {
    needles.add(category);
  }
  for (const word of t.split(/[^a-z0-9]+/)) {
    if (word.length < 4 && !/^\d{2}$/.test(word)) continue;
    if (
      /^(para|como|tengo|quiero|busco|necesito|millones|millon|pesos|cop|hola|este|esta|con|mas|adelante|usar[eé]?|programas?)$/.test(
        word
      )
    ) {
      continue;
    }
    needles.add(word);
  }
  return [...needles].slice(0, 12);
}

function scoreCatalogCandidate(
  product: Product,
  opts: {
    category: string | null;
    usage: UsageProfile | null;
    budgetMax: number | null;
    budgetMin: number | null;
    needles: string[];
    screenInches: number | null;
    panelHints: string[];
  }
): number {
  let score = 0;
  if (opts.category === "portatiles" && !isCompleteLaptop(product)) return -999;
  if (opts.category && product.category !== opts.category) score -= 50;
  if (opts.category && product.category === opts.category) score += 40;
  if (opts.usage && product.usageProfile === opts.usage) score += 28;
  if (product.variant === "recommended") score += 8;
  score += { alto: 10, medio: 5, condicionado: 1 }[product.certainty] ?? 0;

  const bag =
    `${product.name} ${product.brand} ${product.certaintyProfile} ${product.verdict}`.toLowerCase();
  for (const n of opts.needles) {
    if (bag.includes(n)) score += 3;
  }

  if (opts.budgetMax != null) {
    if (product.price <= opts.budgetMax) score += 30;
    else if (product.price <= opts.budgetMax * 1.12) score += 12;
    else score -= 35;
    if (opts.budgetMin != null && product.price < opts.budgetMin * 0.85) {
      score -= 20;
    }
  }

  // Specs de monitor: pulgadas / ultrawide importan más que RAM de un PC.
  if (opts.category === "monitores") {
    const inches = product.filterSpecs.screenInches;
    if (opts.screenInches != null && inches != null) {
      const delta = Math.abs(inches - opts.screenInches);
      if (delta <= 1) score += 35;
      else if (delta <= 3) score += 18;
      else if (delta <= 5) score += 6;
      else score -= 12;
    }
    if (opts.panelHints.includes("ultrawide")) {
      if (
        /ultrawide|ultra.?wide|panoram|21:9|32:9|curv/.test(bag) ||
        (inches != null && inches >= 34)
      ) {
        score += 22;
      }
    }
    // Programación / oficina: priorizar panel útil, no “gaming RGB”.
    if (opts.usage === "office") {
      if ((product.filterSpecs.screenHz ?? 0) <= 100) score += 4;
      if (product.filterSpecs.resolution) score += 4;
    }
  } else {
    const ram = product.filterSpecs.ramGb ?? 0;
    if (opts.usage === "office") {
      if (ram >= 16) score += 10;
      if (!product.filterSpecs.dedicatedGpu) score += 6;
    }
  }

  return score;
}

/**
 * Ranked catalog picks for RECOMMEND. category + budget + usage.
 * Never treats the full chat transcript as a single search string.
 */
export function recommendCatalogForBlob(
  blob: string,
  limit = 8,
  latestUserText?: string
): ToolProductSummary[] {
  const queryText = (latestUserText?.trim() || blob).trim();
  if (requestedSpareKind(queryText) || isSpecificAssortmentQuery(queryText)) {
    return productsFittingQuery(getRuntimeProducts(), queryText)
      .slice(0, limit)
      .map(toSummary);
  }

  const slots = inferConversationSlots(blob, latestUserText, {
    lastProductIds: [],
  });
  const category = slots.lockedCategory ?? detectCategoryHint(blob);
  const range = extractBudgetRange(blob);
  const usage = inferUsageHint(blob);
  const needles = searchNeedles(blob, category);

  let pool = category
    ? getRuntimeProductsByCategory(category)
    : getRuntimeProducts();

  if (category === "portatiles") {
    pool = pool.filter(isCompleteLaptop);
  }

  if (pool.length === 0 && needles.length > 0) {
    const found = new Map<string, Product>();
    for (const needle of needles) {
      for (const p of getRuntimeSearchProducts(needle)) {
        found.set(p.slug, p);
      }
    }
    pool = [...found.values()];
    if (category === "portatiles") pool = pool.filter(isCompleteLaptop);
    if (category) pool = pool.filter((p) => p.category === category);
  }

  if (pool.length === 0) return [];

  const scored = pool
    .map((product) => ({
      product,
      score: scoreCatalogCandidate(product, {
        category,
        usage,
        budgetMax: range?.max ?? null,
        budgetMin: range?.min ?? null,
        needles,
        screenInches: slots.preferredScreenInches,
        panelHints: slots.panelHints,
      }),
    }))
    .filter((row) => row.score > -100)
    .sort((a, b) => b.score - a.score || a.product.price - b.product.price);

  // Prefer in-budget; if none, keep nearest over-budget (transparent alternatives).
  const inBudget =
    range?.max != null
      ? scored.filter((row) => row.product.price <= range.max * 1.12)
      : scored;
  const chosen = (inBudget.length > 0 ? inBudget : scored).slice(0, limit);
  return chosen.map((row) => toSummary(row.product));
}

export interface ToolProductSummary {
  slug: string;
  line: string;
}

export interface ToolRelatedItem {
  slug: string;
  reason: string;
  kind: "similar" | "pairsWith";
}

export interface ToolPolicies {
  text: string;
}

export interface ToolCategoryItem {
  slug: string;
  name: string;
  insight: string;
}

export interface ToolBundle {
  search: ToolProductSummary[];
  products: ToolProductSummary[];
  related: ToolRelatedItem[];
  policies: ToolPolicies;
  categories: ToolCategoryItem[];
  discovery: DiscoveryAssessment;
  /** Pedido concreto (cargador/batería) sin SKU equivalente. */
  assortmentMiss?: boolean;
}

function toSummary(p: Product): ToolProductSummary {
  return { slug: p.slug, line: compactProduct(p) };
}

/** Search catalog by free text. Cap results to keep prompt small. */
export function searchProductsTool(
  query: string,
  limit = 8
): ToolProductSummary[] {
  const q = query.trim();
  if (!q) return [];
  // Prefer ranked recommend when the query looks like a conversation blob.
  if (q.length > 48 || /\n/.test(q)) {
    return recommendCatalogForBlob(q, limit);
  }
  const category = detectCategoryHint(q);
  const found = getRuntimeSearchProducts(q).filter((p) =>
    category === "portatiles" ? isCompleteLaptop(p) : true
  );
  const pool =
    requestedSpareKind(q) || isSpecificAssortmentQuery(q)
      ? productsFittingQuery(found, q)
      : found;
  return pool.slice(0, limit).map(toSummary);
}

/** Fetch a single product by slug. */
export function getProductBySlugTool(slug: string): ToolProductSummary | null {
  const p = getRuntimeProductBySlug(slug.trim());
  return p ? toSummary(p) : null;
}

/** Related / complementary products for a slug (opc. alineados al uso del cliente). */
export function getRelatedTool(
  slug: string,
  limit = 4,
  usageHint: UsageProfile | null = null
): ToolRelatedItem[] {
  const recs = getProductRecommendations(slug, {
    catalog: getRuntimeProducts(),
    similar: Math.ceil(limit / 2),
    pairsWith: Math.ceil(limit / 2),
    usageHint,
  });
  return [
    ...recs.pairsWith.map((r) => ({
      slug: r.product.slug,
      reason: r.reason,
      kind: "pairsWith" as const,
    })),
    ...recs.similar.map((r) => ({
      slug: r.product.slug,
      reason: r.reason,
      kind: "similar" as const,
    })),
  ].slice(0, limit);
}

/** Store shipping / warranty / payment policies (static). */
export function getPoliciesTool(): ToolPolicies {
  return { text: buildStorePoliciesBlock() };
}

/** Category list for orientation. */
export function listCategoriesTool(): ToolCategoryItem[] {
  return getRuntimeCategories().map((c) => ({
    slug: c.slug,
    name: c.name,
    insight: c.insight,
  }));
}

export interface GatherToolsOptions {
  /** Turnos recientes del usuario (hilo), para discovery. */
  conversationBlob?: string;
  forceProducts?: boolean;
  /** Último mensaje (correcciones / presupuesto declinado). */
  latestUserText?: string;
}

/**
 * Gather a SMALL tool context for an OpenAI call. never the full catalog.
 * En fases DISCOVER/BUDGET no inyecta SKUs para evitar sesgo a recomendar temprano.
 */
export function gatherToolsForQuery(
  query: string,
  lastProductIds: string[] = [],
  options: GatherToolsOptions = {}
): ToolBundle {
  const conversationBlob = (options.conversationBlob ?? query).trim() || query;
  const latestUserText = options.latestUserText?.trim() || query;
  const discovery = assessDiscovery(conversationBlob, {
    lastProductIds,
    forceProducts: options.forceProducts,
    latestUserText,
  });

  const policies = getPoliciesTool();
  const categories = listCategoriesTool();

  if (!discovery.allowProducts) {
    return {
      search: [],
      products: [],
      related: [],
      policies,
      categories,
      discovery,
    };
  }

  const spareAsk =
    requestedSpareKind(latestUserText) != null ||
    isSpecificAssortmentQuery(latestUserText);

  const search = recommendCatalogForBlob(conversationBlob, 8, latestUserText);

  const focusedSlug = discovery.focusedProductSlug;
  const focusedSummary = focusedSlug ? getProductBySlugTool(focusedSlug) : null;

  const anchors =
    spareAsk || discovery.clearProductAnchors || discovery.phase === "product_qa"
      ? []
      : lastProductIds;
  const fromLast = anchors
    .slice(0, 4)
    .map((slug) => getProductBySlugTool(slug))
    .filter((p): p is ToolProductSummary => p != null)
    .filter((p) => {
      if (focusedSlug && p.slug === focusedSlug) return true;
      if (!discovery.lockedCategory) return true;
      const full = getRuntimeProductBySlug(p.slug);
      return !full || full.category === discovery.lockedCategory;
    });

  const fromSearch = discovery.phase === "product_qa" ? [] : search.slice(0, 6);
  const seen = new Set<string>();
  const products: ToolProductSummary[] = [];
  for (const p of [focusedSummary, ...fromLast, ...fromSearch].filter(
    (row): row is ToolProductSummary => row != null
  )) {
    if (seen.has(p.slug)) continue;
    seen.add(p.slug);
    products.push(p);
    if (products.length >= (discovery.phase === "product_qa" ? 2 : 8)) break;
  }

  const relatedSeed = fromLast[0]?.slug ?? search[0]?.slug;
  const usageHint = inferUsageHint(conversationBlob);
  const related =
    spareAsk || discovery.phase === "product_qa" || !relatedSeed
      ? []
      : getRelatedTool(relatedSeed, 4, usageHint);

  return {
    search,
    products,
    related,
    policies,
    categories,
    discovery,
    assortmentMiss: spareAsk && products.length === 0,
  };
}

/** Serialize tool results into a compact expert-facing prompt block. */
export function formatToolBundleForPrompt(
  bundle: ToolBundle,
  extras?: { knowledgeNotes?: string[]; webLookupNotes?: string[] }
): string {
  const lines: string[] = [];

  lines.push(formatDiscoveryForPrompt(bundle.discovery));
  lines.push(formatSlotsForPrompt(bundle.discovery.slots));
  lines.push("");

  const notes = extras?.knowledgeNotes?.filter((n) => n.trim()) ?? [];
  if (notes.length > 0) {
    lines.push("CONOCIMIENTO OPERADOR (integrar ya; no contradice el catálogo):");
    for (const note of notes) lines.push(`- ${note}`);
    lines.push("");
  }

  const webNotes = extras?.webLookupNotes?.filter((n) => n.trim()) ?? [];
  if (webNotes.length > 0) {
    for (const note of webNotes) lines.push(note);
    lines.push("");
  }

  lines.push("PRODUCTOS (única fuente permitida para recomendar):");
  if (bundle.discovery.phase === "product_qa") {
    lines.push(
      bundle.products.length === 0
        ? "(sin SKU anclado: pedí el modelo. productIds=[]. NO cambies de categoría.)"
        : "(fase PRODUCT_QA: respondé SOLO sobre este SKU. Specs de tienda: la línea. Si falta el dato y hay WEB_MODELO, usá solo esos recortes y aclará que no es ficha de tienda. NO inventes ranuras, MIL-STD ni precios. productIds=[ese slug].)"
    );
    for (const p of bundle.products) lines.push(`- ${p.line}`);
  } else if (bundle.products.length === 0) {
    if (bundle.assortmentMiss) {
      lines.push(
        "(ningún SKU equivalente: decí que ahora mismo no lo tenemos. productIds=[]. NO ofrezcas pads, cables ni otra familia. NO preguntes gaming/oficina. escalate=false.)"
      );
    } else {
      lines.push(
        bundle.discovery.allowProducts
          ? "(ninguno en este recorte: pedí UN detalle fino: uso más concreto o presupuesto. NUNCA digas que la tienda no tiene catálogo. NUNCA escalate=true solo por esto.)"
          : "(catálogo cerrado en esta fase: NO recomiendes SKUs; productIds=[])"
      );
    }
  } else {
    for (const p of bundle.products) lines.push(`- ${p.line}`);
  }

  if (bundle.related.length > 0) {
    lines.push("");
    lines.push("RELACIONADOS / COMPLEMENTOS:");
    for (const r of bundle.related) {
      lines.push(`- ${r.slug} [${r.kind}] ${r.reason}`);
    }
  }

  lines.push("");
  lines.push("CATEGORÍAS:");
  for (const c of bundle.categories) {
    lines.push(`- ${c.slug}: ${c.name}. ${c.insight}`);
  }

  lines.push("");
  lines.push("POLÍTICAS DE TIENDA:");
  lines.push(bundle.policies.text);

  return lines.join("\n");
}
