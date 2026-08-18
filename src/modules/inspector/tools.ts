/**
 * Typed READ-ONLY catalog tools for the Inspector orchestrator.
 * No writes, no payments, no side effects.
 */
import type { Product } from "@/data/products";
import {
  getRuntimeCategories,
  getRuntimeProductBySlug,
  getRuntimeProducts,
  getRuntimeSearchProducts,
} from "@/lib/catalog/runtime";
import { isCompleteLaptop } from "@/lib/catalog/productKind";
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
  if (/(oficina|excel|zoom|reunion|home office|estudio|trabajo|office)/.test(t)) {
    return "office";
  }
  return null;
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
  const category = detectCategoryHint(q);
  return getRuntimeSearchProducts(q)
    .filter((p) => (category === "portatiles" ? isCompleteLaptop(p) : true))
    .slice(0, limit)
    .map(toSummary);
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
  /** Textos recientes del usuario (hilo), para discovery. */
  conversationBlob?: string;
  forceProducts?: boolean;
}

/**
 * Gather a SMALL tool context for an OpenAI call — never the full catalog.
 * En fases DISCOVER/BUDGET no inyecta SKUs para evitar sesgo a recomendar temprano.
 */
export function gatherToolsForQuery(
  query: string,
  lastProductIds: string[] = [],
  options: GatherToolsOptions = {}
): ToolBundle {
  const conversationBlob = (options.conversationBlob ?? query).trim() || query;
  const discovery = assessDiscovery(conversationBlob, {
    lastProductIds,
    forceProducts: options.forceProducts,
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

  const search = searchProductsTool(conversationBlob, 8).filter((row) => {
    const product = getRuntimeProductBySlug(row.slug);
    if (!product) return false;
    if (detectCategoryHint(conversationBlob) === "portatiles") {
      return isCompleteLaptop(product);
    }
    return true;
  });

  const fromLast = lastProductIds
    .slice(0, 4)
    .map((slug) => getProductBySlugTool(slug))
    .filter((p): p is ToolProductSummary => p != null);

  const fromSearch = search.slice(0, 6);
  const seen = new Set<string>();
  const products: ToolProductSummary[] = [];
  for (const p of [...fromLast, ...fromSearch]) {
    if (seen.has(p.slug)) continue;
    seen.add(p.slug);
    products.push(p);
    if (products.length >= 8) break;
  }

  const relatedSeed = fromLast[0]?.slug ?? search[0]?.slug;
  const usageHint = inferUsageHint(conversationBlob);
  const related = relatedSeed ? getRelatedTool(relatedSeed, 4, usageHint) : [];

  return {
    search,
    products,
    related,
    policies,
    categories,
    discovery,
  };
}

/** Serialize tool results into a compact expert-facing prompt block. */
export function formatToolBundleForPrompt(
  bundle: ToolBundle,
  extras?: { knowledgeNotes?: string[] }
): string {
  const lines: string[] = [];

  lines.push(formatDiscoveryForPrompt(bundle.discovery));
  lines.push("");

  const notes = extras?.knowledgeNotes?.filter((n) => n.trim()) ?? [];
  if (notes.length > 0) {
    lines.push("CONOCIMIENTO OPERADOR (integrar ya; no contradice el catálogo):");
    for (const note of notes) lines.push(`- ${note}`);
    lines.push("");
  }

  lines.push("PRODUCTOS (única fuente permitida para recomendar):");
  if (bundle.products.length === 0) {
    lines.push(
      bundle.discovery.allowProducts
        ? "(ninguno — admití que no hay match o pedí un detalle fino)"
        : "(catálogo cerrado en esta fase — NO recomiendes SKUs; productIds=[])"
    );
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
    lines.push(`- ${c.slug}: ${c.name} — ${c.insight}`);
  }

  lines.push("");
  lines.push("POLÍTICAS DE TIENDA:");
  lines.push(bundle.policies.text);

  return lines.join("\n");
}
