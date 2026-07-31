/**
 * Recomendaciones de producto — pensado para catálogo dinámico (API/CMS).
 *
 * Prioridad:
 * 1. Relaciones curadas en el producto (`compatibleWith` / `combo`)
 * 2. Afinidad de categorías (`categoryAffinities`) + `usageProfile`
 * 3. Scoring por specs/marca/precio (fallback escalable, sin parsear nombres)
 *
 * El array seed de `products` es solo el adaptador actual; pasá `catalog` cuando
 * la fuente sea DB o un fetch.
 */
import { getProductBySlug, products, type Product, type UsageProfile } from "@/data/products";
import { CATEGORY_AFFINITIES } from "@/data/categoryAffinities";
import { getCategoryName } from "@/lib/categoryUtils";

export interface RelatedProductItem {
  product: Product;
  reason: string;
}

export interface ProductRecommendations {
  similar: RelatedProductItem[];
  pairsWith: RelatedProductItem[];
}

export interface RecommendationOptions {
  /** Catálogo completo — en producción: resultado de API / query */
  catalog?: Product[];
  similar?: number;
  pairsWith?: number;
}

const CONFLICTING_PROFILES: Array<[UsageProfile, UsageProfile]> = [
  ["office", "gaming"],
  ["business", "gaming"],
];

function profilesConflict(a: Product, b: Product): boolean {
  const peripheral = new Set(["audio", "mouses", "webcams"]);
  if (!peripheral.has(a.category) && !peripheral.has(b.category)) return false;

  return CONFLICTING_PROFILES.some(
    ([x, y]) =>
      (a.usageProfile === x && b.usageProfile === y) ||
      (a.usageProfile === y && b.usageProfile === x)
  );
}

function bySlug(catalog: Product[]): Map<string, Product> {
  return new Map(catalog.map((p) => [p.slug, p]));
}

function priceProximityScore(a: number, b: number): number {
  const ratio = Math.min(a, b) / Math.max(a, b);
  if (ratio >= 0.75) return 40;
  if (ratio >= 0.5) return 22;
  if (ratio >= 0.35) return 10;
  return 0;
}

function sharedSpecScore(a: Product, b: Product): number {
  const keys = new Set([...Object.keys(a.filterSpecs), ...Object.keys(b.filterSpecs)]);
  let score = 0;
  for (const key of keys) {
    const av = a.filterSpecs[key as keyof typeof a.filterSpecs];
    const bv = b.filterSpecs[key as keyof typeof b.filterSpecs];
    if (av === undefined || bv === undefined) continue;
    if (av === bv) score += 18;
  }
  return score;
}

function similarScore(base: Product, candidate: Product): number {
  if (candidate.slug === base.slug) return -Infinity;
  if (candidate.category !== base.category) return -Infinity;
  if (profilesConflict(base, candidate)) return -Infinity;

  let score = 30;
  if (candidate.brand === base.brand) score += 28;
  if (candidate.usageProfile === base.usageProfile) score += 22;
  score += priceProximityScore(base.price, candidate.price);
  score += sharedSpecScore(base, candidate);
  return score;
}

function similarReason(base: Product, candidate: Product): string {
  if (candidate.brand === base.brand) return `Misma marca · ${candidate.brand}`;
  if (candidate.usageProfile === base.usageProfile) {
    return "Mismo perfil de uso";
  }
  const ratio = Math.min(base.price, candidate.price) / Math.max(base.price, candidate.price);
  if (ratio >= 0.6) return "Rango de precio y uso similares";
  return `Otra opción en ${getCategoryName(base.category)}`;
}

/** Une combo legacy + compatibleWith + links inversos del catálogo */
function collectExplicitPairs(
  base: Product,
  catalog: Product[],
  index: Map<string, Product>,
  exclude: Set<string>
): RelatedProductItem[] {
  const items: RelatedProductItem[] = [];
  const push = (slug: string, reason: string) => {
    if (exclude.has(slug)) return;
    const product = index.get(slug);
    if (!product) return;
    items.push({ product, reason });
    exclude.add(slug);
  };

  if (base.combo) push(base.combo.slug, base.combo.note);

  for (const link of base.compatibleWith ?? []) {
    push(link.slug, link.reason);
  }

  for (const other of catalog) {
    if (other.slug === base.slug) continue;
    if (other.combo?.slug === base.slug) {
      push(other.slug, other.combo.note);
    }
    for (const link of other.compatibleWith ?? []) {
      if (link.slug === base.slug) {
        push(other.slug, link.reason);
      }
    }
  }

  return items;
}

function complementScore(base: Product, candidate: Product): number {
  if (candidate.slug === base.slug) return -Infinity;
  if (candidate.category === base.category) return -Infinity;
  if (profilesConflict(base, candidate)) return -Infinity;

  let score = 0;
  const affinities = CATEGORY_AFFINITIES[base.category] ?? [];
  const catMatch = affinities.find((h) => h.category === candidate.category);
  if (catMatch) score += 35;
  else score -= 25;

  if (candidate.usageProfile === base.usageProfile) score += 40;
  else if (
    (base.usageProfile === "creator" && candidate.usageProfile === "gaming") ||
    (base.usageProfile === "gaming" && candidate.usageProfile === "creator")
  ) {
    score += 15;
  }

  // Señales de specs (escalables con catálogo real)
  if (base.filterSpecs.dedicatedGpu && candidate.category === "monitores") score += 20;
  if (base.filterSpecs.componentType === "gpu" && candidate.filterSpecs.componentType === "psu") {
    score += 30;
  }
  if (base.filterSpecs.componentType === "psu" && candidate.filterSpecs.componentType === "gpu") {
    score += 30;
  }
  if (
    base.category === "monitores" &&
    Number(base.filterSpecs.refreshHz ?? 0) >= 144 &&
    (candidate.filterSpecs.dedicatedGpu === true || candidate.filterSpecs.componentType === "gpu")
  ) {
    score += 25;
  }

  score += Math.min(12, priceProximityScore(base.price, candidate.price) / 4);
  return score;
}

function complementReason(base: Product, candidate: Product): string {
  if (candidate.usageProfile === base.usageProfile) {
    return "Mismo perfil de uso — encajan en el mismo setup";
  }
  const hint = (CATEGORY_AFFINITIES[base.category] ?? []).find(
    (h) => h.category === candidate.category
  );
  if (hint) return hint.reason;
  return "Suele usarse junto en el mismo setup";
}

export function getProductRecommendations(
  slug: string,
  options: RecommendationOptions = {}
): ProductRecommendations {
  const catalog = options.catalog ?? products;
  const limits = {
    similar: options.similar ?? 3,
    pairsWith: options.pairsWith ?? 3,
  };

  const index = bySlug(catalog);
  const base = index.get(slug) ?? getProductBySlug(slug);
  if (!base) return { similar: [], pairsWith: [] };

  const used = new Set<string>([base.slug]);
  const pairsWith = collectExplicitPairs(base, catalog, index, used);

  // Fallback heurístico solo si faltan pares curados
  if (pairsWith.length < limits.pairsWith) {
    const scored = catalog
      .filter((p) => !used.has(p.slug))
      .map((product) => ({
        product,
        score: complementScore(base, product),
        reason: complementReason(base, product),
      }))
      .filter((c) => c.score > 25)
      .sort((a, b) => b.score - a.score);

    for (const item of scored) {
      if (pairsWith.length >= limits.pairsWith) break;
      if (used.has(item.product.slug)) continue;
      pairsWith.push({ product: item.product, reason: item.reason });
      used.add(item.product.slug);
    }
  }

  const similar = catalog
    .filter((p) => !used.has(p.slug))
    .map((product) => ({
      product,
      score: similarScore(base, product),
      reason: similarReason(base, product),
    }))
    .filter((c) => c.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limits.similar)
    .map(({ product, reason }) => ({ product, reason }));

  return { similar, pairsWith };
}

export function getRelatedProducts(slug: string, limit = 3, catalog?: Product[]): Product[] {
  return getProductRecommendations(slug, {
    catalog,
    similar: limit,
    pairsWith: 0,
  }).similar.map((item) => item.product);
}
