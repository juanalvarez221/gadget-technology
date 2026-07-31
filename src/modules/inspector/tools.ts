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
import {
  buildStorePoliciesBlock,
  compactProduct,
} from "@/lib/inspectorCatalogContext";
import { getProductRecommendations } from "@/lib/productRelations";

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
  return getRuntimeSearchProducts(q).slice(0, limit).map(toSummary);
}

/** Fetch a single product by slug. */
export function getProductBySlugTool(slug: string): ToolProductSummary | null {
  const p = getRuntimeProductBySlug(slug.trim());
  return p ? toSummary(p) : null;
}

/** Related / complementary products for a slug. */
export function getRelatedTool(
  slug: string,
  limit = 4
): ToolRelatedItem[] {
  const recs = getProductRecommendations(slug, {
    catalog: getRuntimeProducts(),
    similar: Math.ceil(limit / 2),
    pairsWith: Math.ceil(limit / 2),
  });
  return [
    ...recs.similar.map((r) => ({
      slug: r.product.slug,
      reason: r.reason,
      kind: "similar" as const,
    })),
    ...recs.pairsWith.map((r) => ({
      slug: r.product.slug,
      reason: r.reason,
      kind: "pairsWith" as const,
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

/**
 * Gather a SMALL tool context for an OpenAI call — never the full catalog.
 */
export function gatherToolsForQuery(
  query: string,
  lastProductIds: string[] = []
): ToolBundle {
  const search = searchProductsTool(query, 8);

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
  const related = relatedSeed ? getRelatedTool(relatedSeed, 4) : [];

  return {
    search,
    products,
    related,
    policies: getPoliciesTool(),
    categories: listCategoriesTool(),
  };
}

/** Serialize tool results into a compact prompt block. */
export function formatToolBundleForPrompt(bundle: ToolBundle): string {
  const lines: string[] = [];

  lines.push("Productos recuperados (herramientas):");
  if (bundle.products.length === 0) {
    lines.push("(ninguno — pedí más detalle o admití que no hay match)");
  } else {
    for (const p of bundle.products) lines.push(`- ${p.line}`);
  }

  if (bundle.related.length > 0) {
    lines.push("");
    lines.push("Relacionados / complementos:");
    for (const r of bundle.related) {
      lines.push(`- ${r.slug} [${r.kind}] ${r.reason}`);
    }
  }

  lines.push("");
  lines.push("Categorías:");
  for (const c of bundle.categories) {
    lines.push(`- ${c.slug}: ${c.name} — ${c.insight}`);
  }

  lines.push("");
  lines.push("Políticas de tienda:");
  lines.push(bundle.policies.text);

  return lines.join("\n");
}
