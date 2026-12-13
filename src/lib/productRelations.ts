/**
 * Recomendaciones de producto. pensado para catálogo dinámico (API/CMS).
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
  /** Catálogo completo. en producción: resultado de API / query */
  catalog?: Product[];
  similar?: number;
  pairsWith?: number;
  /**
   * Necesidad del cliente (uso real). Si viene, prioriza complementos
   * alineados y degrada periferia que pelea con ese uso (ej. RGB gamer en oficina).
   */
  usageHint?: UsageProfile | null;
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

function conflictsWithNeed(candidate: Product, need: UsageProfile): boolean {
  if (need === "office" || need === "business") {
    return (
      candidate.usageProfile === "gaming" &&
      (candidate.category === "audio" ||
        candidate.category === "mouses" ||
        candidate.category === "monitores")
    );
  }
  if (need === "gaming") {
    return (
      (candidate.usageProfile === "office" || candidate.usageProfile === "business") &&
      candidate.category === "mouses"
    );
  }
  return false;
}

/** Categorías de complemento que suelen sumar según el uso del cliente. */
export function preferredComplementCategories(
  baseCategory: Product["category"],
  need: UsageProfile | null
): Product["category"][] {
  if (need === "gaming") {
    if (baseCategory === "portatiles") return ["monitores", "mouses", "audio"];
    if (baseCategory === "monitores") return ["mouses", "audio", "componentes"];
    if (baseCategory === "componentes") return ["monitores", "audio", "mouses"];
    if (baseCategory === "mouses") return ["audio", "monitores"];
    if (baseCategory === "audio") return ["mouses", "monitores", "webcams"];
    return ["monitores", "mouses", "audio"];
  }
  if (need === "creator") {
    if (baseCategory === "portatiles" || baseCategory === "tablets") {
      return ["monitores", "mouses", "audio"];
    }
    if (baseCategory === "monitores") return ["portatiles", "mouses"];
    if (baseCategory === "webcams") return ["audio", "monitores"];
    return ["monitores", "audio", "mouses"];
  }
  if (need === "office" || need === "business" || need === "general") {
    if (baseCategory === "portatiles" || baseCategory === "tablets") {
      return ["webcams", "audio", "mouses", "monitores"];
    }
    if (baseCategory === "webcams") return ["audio", "mouses"];
    if (baseCategory === "audio") return ["webcams", "mouses"];
    if (baseCategory === "mouses") return ["webcams", "audio"];
    if (baseCategory === "monitores") return ["webcams", "mouses", "audio"];
    if (baseCategory === "impresion") return [];
    return ["webcams", "audio", "mouses"];
  }
  // Sin necesidad explícita: afinidades genéricas de categoría
  return (CATEGORY_AFFINITIES[baseCategory] ?? []).map((h) => h.category);
}

function needBoost(
  candidate: Product,
  base: Product,
  usageHint: UsageProfile | null
): number {
  if (!usageHint) return 0;
  if (conflictsWithNeed(candidate, usageHint)) return -100;

  let score = 0;
  if (candidate.usageProfile === usageHint) score += 45;
  else if (candidate.usageProfile === "general") score += 8;

  const preferred = preferredComplementCategories(base.category, usageHint);
  const idx = preferred.indexOf(candidate.category);
  if (idx >= 0) score += 40 - idx * 8;
  else score -= 15;

  // Oficina/reuniones: webcam + audio con mic suman más que un monitor gamer
  if (
    (usageHint === "office" || usageHint === "business") &&
    candidate.category === "audio" &&
    candidate.filterSpecs.hasMicrophone
  ) {
    score += 15;
  }
  if (
    usageHint === "gaming" &&
    candidate.category === "monitores" &&
    Number(candidate.filterSpecs.refreshHz ?? 0) >= 144
  ) {
    score += 18;
  }
  if (
    usageHint === "creator" &&
    candidate.category === "monitores" &&
    (candidate.filterSpecs.resolution === "4k" ||
      candidate.filterSpecs.resolution === "qhd" ||
      candidate.filterSpecs.resolution === "1440p")
  ) {
    score += 16;
  }

  return score;
}

function complementScore(
  base: Product,
  candidate: Product,
  usageHint: UsageProfile | null = null
): number {
  if (candidate.slug === base.slug) return -Infinity;
  if (candidate.category === base.category) return -Infinity;
  if (profilesConflict(base, candidate)) return -Infinity;
  if (usageHint && conflictsWithNeed(candidate, usageHint)) return -Infinity;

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
  score += needBoost(candidate, base, usageHint);
  return score;
}

function complementReason(
  base: Product,
  candidate: Product,
  usageHint: UsageProfile | null = null
): string {
  if (usageHint === "gaming") {
    if (candidate.category === "monitores") {
      return "Para gaming: panel que aproveche la GPU y el refresco del setup";
    }
    if (candidate.category === "mouses") {
      return "Para gaming: control preciso que completa el kit sin pagar de más al pedo";
    }
    if (candidate.category === "audio") {
      return "Para gaming/stream: audio con micrófono acorde al uso intenso";
    }
  }
  if (usageHint === "office" || usageHint === "business") {
    if (candidate.category === "webcams") {
      return "Para reuniones: imagen estable en Zoom/Meet sin sobredimensionar";
    }
    if (candidate.category === "audio") {
      return "Para llamadas: micrófono claro; priorizá voz antes que RGB";
    }
    if (candidate.category === "mouses") {
      return "Para oficina: precisión y comodidad en jornadas largas";
    }
    if (candidate.category === "monitores") {
      return "Para productividad: más espacio de pantalla sin Hz de competitive";
    }
  }
  if (usageHint === "creator") {
    if (candidate.category === "monitores") {
      return "Para creación: panel que ayude a ver detalle/color en tu flujo";
    }
    if (candidate.category === "audio") {
      return "Para creación/calls: monitoreo o micrófono según tu flujo";
    }
  }

  if (candidate.usageProfile === base.usageProfile) {
    return "Mismo perfil de uso: encajan en el mismo setup";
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
  const usageHint = options.usageHint ?? null;

  const index = bySlug(catalog);
  const base = index.get(slug) ?? getProductBySlug(slug);
  if (!base) return { similar: [], pairsWith: [] };

  const used = new Set<string>([base.slug]);
  let pairsWith = collectExplicitPairs(base, catalog, index, used);

  // Reordenar / filtrar pares curados según la necesidad del cliente
  if (usageHint) {
    pairsWith = pairsWith
      .filter((item) => !conflictsWithNeed(item.product, usageHint))
      .map((item) => ({
        product: item.product,
        reason: complementReason(base, item.product, usageHint) || item.reason,
        score: needBoost(item.product, base, usageHint),
      }))
      .sort((a, b) => b.score - a.score)
      .map(({ product, reason }) => ({ product, reason }));
  }

  // Fallback heurístico solo si faltan pares curados
  if (pairsWith.length < limits.pairsWith) {
    const preferred = preferredComplementCategories(base.category, usageHint);
    const scored = catalog
      .filter((p) => !used.has(p.slug))
      .map((product) => ({
        product,
        score: complementScore(base, product, usageHint),
        reason: complementReason(base, product, usageHint),
      }))
      .filter((c) => c.score > 25)
      .sort((a, b) => {
        if (usageHint && preferred.length > 0) {
          const ai = preferred.indexOf(a.product.category);
          const bi = preferred.indexOf(b.product.category);
          const aPref = ai === -1 ? 99 : ai;
          const bPref = bi === -1 ? 99 : bi;
          if (aPref !== bPref) return aPref - bPref;
        }
        return b.score - a.score;
      });

    for (const item of scored) {
      if (pairsWith.length >= limits.pairsWith) break;
      if (used.has(item.product.slug)) continue;
      // Evitar dos del mismo tipo de complemento si ya hay necesidad clara
      if (
        usageHint &&
        pairsWith.some((p) => p.product.category === item.product.category)
      ) {
        continue;
      }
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
