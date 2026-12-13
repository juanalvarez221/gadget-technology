/**
 * Ancla de SKU del hilo: el Inspector sigue el producto que el cliente nombró
 * y no reinterpreta cada mensaje como una búsqueda nueva de catálogo.
 */
import type { Product } from "@/data/products";
import { isCompleteLaptop } from "@/lib/catalog/productKind";
import {
  getRuntimeProductBySlug,
  getRuntimeProducts,
} from "@/lib/catalog/runtime";

const GENERIC_TOKENS = new Set([
  "portatil",
  "portatiles",
  "laptop",
  "laptops",
  "notebook",
  "notebooks",
  "computador",
  "computadora",
  "monitor",
  "monitores",
  "pantalla",
  "tablet",
  "tablets",
  "pc",
  "ssd",
  "hdd",
  "nvme",
  "ram",
  "gb",
  "tb",
  "ddr3",
  "ddr4",
  "ddr5",
  "pulgadas",
  "pulgada",
  "negro",
  "negra",
  "blanco",
  "blanca",
  "nuevo",
  "nueva",
  "gamer",
  "gaming",
  "core",
  "intel",
  "amd",
  "disco",
  "memoria",
  "almacenamiento",
  "equipo",
  "modelo",
  "ficha",
  "cuenta",
  "para",
  "con",
  "del",
  "una",
  "unos",
  "unas",
  "este",
  "esta",
  "eso",
  "the",
  "and",
  "asus",
  "lenovo",
  "dell",
  "hp",
  "acer",
  "msi",
  "apple",
  "samsung",
  "logitech",
  "janus",
  "unitec",
  "kingston",
  "adata",
]);

const SPEC_QUESTION_NEEDLES = [
  "certificacion militar",
  "certificacion millitar",
  "mil-std",
  "mil std",
  "militar",
  "rugged",
  "ampliar",
  "actualiz",
  "upgrade",
  "mejorar la ram",
  "mejorar ram",
  "mas ram",
  "más ram",
  "ranura",
  "soldada",
  "extraible",
  "extraíble",
  "se le puede",
  "se le podra",
  "se le podrá",
  "se puede mejorar",
  "se puede ampliar",
  "cambiar el ssd",
  "cambiar ssd",
  "mas memoria",
  "más memoria",
  "cuenta con",
  "trae gpu",
  "tiene gpu",
  "tiene ram",
  "cuanta ram",
  "cuánta ram",
  "cuanto pesa",
  "cuánto pesa",
  "autonomia",
  "autonomía",
  "horas de bateria",
  "garantia",
  "garantía",
  "es actualizable",
  "es expandable",
  "es expandible",
];

const DEICTIC_NEEDLES = [
  "si es",
  "sí es",
  "ese mismo",
  "esa misma",
  "ese equipo",
  "esa maquina",
  "esa máquina",
  "ese portatil",
  "ese portátil",
  "el asus",
  "la asus",
  "ese modelo",
  "esta ficha",
  "esta maquina",
  "este modelo",
];

const SHORT_REJECTION = new Set([
  "no",
  "no.",
  "no!",
  "eso no",
  "eso no.",
  "no es",
  "no es.",
  "no es eso",
  "no era eso",
  "no quiero eso",
  "no era eso.",
]);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function collapse(text: string): string {
  return normalize(text).replace(/[^a-z0-9]+/g, " ").trim();
}

function tokensOf(text: string): string[] {
  const t = normalize(text);
  const parts = t.split(/[^a-z0-9]+/).filter((w) => w.length >= 2);
  const compounds = t.match(/[a-z]*\d+[a-z0-9\-]*/g) ?? [];
  return [...new Set([...parts, ...compounds.map((c) => normalize(c))])];
}

function isDistinctiveToken(token: string): boolean {
  if (GENERIC_TOKENS.has(token)) return false;
  if (/\d/.test(token) && token.length >= 3) return true;
  return token.length >= 4;
}

function productBag(product: Product): string {
  return normalize(
    `${product.name} ${product.slug} ${product.brand} ${product.sku ?? ""}`
  );
}

function scoreProductMention(text: string, product: Product): number {
  const query = collapse(text);
  if (!query) return 0;
  const name = collapse(product.name);
  const bag = productBag(product);
  const collapsedBag = collapse(`${product.name} ${product.slug}`);

  if (name.length >= 12 && query === name) return 1000;
  if (name.length >= 16 && query.includes(name)) return 920;
  if (name.length >= 16 && name.includes(query) && tokensOf(text).length >= 5) {
    return 840;
  }

  const queryTokens = tokensOf(text);
  let distinctiveHits = 0;
  let score = 0;
  let brandHit = false;

  const brand = normalize(product.brand);
  if (brand.length >= 3 && queryTokens.includes(brand)) {
    brandHit = true;
  }

  for (const token of queryTokens) {
    if (token === brand) continue;
    if (!isDistinctiveToken(token)) continue;
    if (bag.includes(token) || collapsedBag.includes(token)) {
      distinctiveHits += 1;
      score += /\d/.test(token) ? 18 : token.length >= 6 ? 14 : 10;
    }
  }

  if (distinctiveHits === 0) return 0;
  if (brandHit) score += 6;

  const wantsLaptop = /\b(portatil|laptop|notebook)\b/.test(normalize(text));
  if (wantsLaptop && isCompleteLaptop(product)) score += 24;
  if (wantsLaptop && !isCompleteLaptop(product)) score -= 50;

  if (product.category === "portatiles" && /vivobook|zenbook|thinkpad|ideapad|macbook/.test(bag)) {
    if (queryTokens.some((t) => ["vivobook", "zenbook", "thinkpad", "ideapad", "macbook"].includes(t))) {
      score += 8;
    }
  }

  if (distinctiveHits === 1 && !/\d/.test(query) && score < 28) return 0;
  return score;
}

export interface MentionedProductHit {
  product: Product;
  score: number;
}

/**
 * Resuelve productos nombrados con criterio de ficha, no por marca suelta.
 * “asus” solo no devuelve todo el catálogo Asus.
 */
export function resolveMentionedProducts(
  text: string,
  options: { limit?: number; minScore?: number } = {}
): Product[] {
  const limit = options.limit ?? 4;
  const minScore = options.minScore ?? 24;
  const query = collapse(text);
  const catalog = getRuntimeProducts();

  if (query.length >= 12) {
    const exact = catalog.filter((product) => collapse(product.name) === query);
    if (exact.length === 1) return exact;
    if (exact.length > 1) {
      const laptops = exact.filter(isCompleteLaptop);
      return (laptops.length > 0 ? laptops : exact).slice(0, limit);
    }
  }

  const queryDistinct = tokensOf(text).filter(isDistinctiveToken);
  if (queryDistinct.length === 0) return [];

  const ranked: MentionedProductHit[] = [];
  for (const product of catalog) {
    const bag = productBag(product);
    if (!queryDistinct.some((token) => bag.includes(token))) continue;
    const score = scoreProductMention(text, product);
    if (score < minScore) continue;
    ranked.push({ product, score });
  }

  ranked.sort((a, b) => b.score - a.score || a.product.price - b.product.price);
  if (ranked.length === 0) return [];

  const top = ranked[0]!;
  const uniqueEnough =
    ranked.length === 1 ||
    top.score >= 800 ||
    top.score >= (ranked[1]?.score ?? 0) * 1.45;

  if (uniqueEnough) return [top.product];
  return ranked.slice(0, limit).map((row) => row.product);
}

/** Palabras de la frase que no identifican un modelo. */
const PHRASE_STOPWORDS = new Set([
  "comparar", "compara", "comparame", "comparacion", "compare", "versus", "vs",
  "contra", "entre", "cual", "cuales", "mejor", "que", "diferencia", "diferencias",
  "el", "la", "los", "las", "un", "una", "de", "del", "para", "con", "me", "mi",
  "conviene", "es", "quiero", "combo", "va", "bien", "junto", "compatible", "kit",
  "completo", "esta", "este", "ese", "esa", "otro", "otra",
]);

function phraseTokens(phrase: string): string[] {
  return tokensOf(phrase).filter((t) => !PHRASE_STOPWORDS.has(t));
}

/**
 * Resuelve UN producto a partir de una frase corta (“logitech brio 4k”):
 * cuenta qué tokens del modelo aparecen en la ficha y exige al menos uno
 * distintivo (no la marca sola). Empate → el nombre más corto (más exacto).
 */
export function resolveProductPhrase(phrase: string): Product | null {
  const tokens = phraseTokens(phrase);
  if (tokens.length === 0) return null;

  let best: { product: Product; score: number; coverage: number; len: number } | null = null;
  for (const product of getRuntimeProducts()) {
    const bag = collapse(`${product.name} ${product.slug} ${product.brand} ${product.sku ?? ""}`);
    const words = new Set(bag.split(" "));
    const brand = normalize(product.brand);
    let score = 0;
    let hits = 0;
    let strongHits = 0;
    for (const token of tokens) {
      const hit = words.has(token) || (token.length >= 4 && bag.includes(token));
      if (!hit) continue;
      hits += 1;
      if (token === brand) {
        score += 1;
      } else if (/\d/.test(token)) {
        score += 4;
        strongHits += 1;
      } else if (token.length >= 4 && !GENERIC_TOKENS.has(token)) {
        score += 3;
        strongHits += 1;
      } else {
        score += 1;
      }
    }
    if (strongHits === 0) continue;
    const coverage = hits / tokens.length;
    if (coverage < 0.5) continue;
    const len = product.name.length;
    if (
      !best ||
      score > best.score ||
      (score === best.score && coverage > best.coverage) ||
      (score === best.score && coverage === best.coverage && len < best.len)
    ) {
      best = { product, score, coverage, len };
    }
  }
  return best?.product ?? null;
}

/**
 * “comparar A vs B (para …)” → ["A", "B"]. Solo con un separador explícito;
 * el uso que viene al final (“para reuniones…”) no es parte del modelo.
 */
export function splitComparePhrase(text: string): [string, string] | null {
  const t = normalize(text)
    .replace(
      /^.*?\b(comparar|compara|comparame|comparacion de|diferencias? entre|que es mejor|cual es mejor|cual me conviene)\b/,
      ""
    )
    .trim();
  const separator = /\s(?:vs\.?|versus|contra)\s/.test(` ${t} `)
    ? /\s+(?:vs\.?|versus|contra)\s+/
    : /\s+(?:o|y)\s+/;
  const parts = t.split(separator);
  if (parts.length !== 2) return null;
  const left = parts[0]!.trim();
  const right = parts[1]!.split(/\s+(?:para|por|en|que|porque)\s+/)[0]!.trim();
  if (phraseTokens(left).length === 0 || phraseTokens(right).length === 0) return null;
  return [left, right];
}

/** Par explícito “A vs B” resuelto lado por lado (nunca dos variantes de A). */
export function resolveComparePair(text: string): [Product, Product] | null {
  const sides = splitComparePhrase(text);
  if (!sides) return null;
  const a = resolveProductPhrase(sides[0]);
  const b = resolveProductPhrase(sides[1]);
  if (!a || !b || a.slug === b.slug) return null;
  return [a, b];
}

/** “qué combo va bien con la logitech brio 4k para …” → “logitech brio 4k”. */
export function extractComplementBasePhrase(text: string): string | null {
  const t = normalize(text);
  const match =
    /\b(?:va bien con|combina con|junto con|compatible con|complementar|complemento para|accesorios para)\s+(?:el|la|los|las|mi|un|una)?\s*(.+)$/.exec(t);
  if (!match) return null;
  const phrase = match[1]!.split(/\s+(?:para|por|en|que|porque)\s+/)[0]!.trim();
  return phraseTokens(phrase).length > 0 ? phrase : null;
}

export function isProductSpecQuestion(text: string): boolean {
  const t = normalize(text);
  return SPEC_QUESTION_NEEDLES.some((n) => t.includes(n));
}

export function isProductDeicticFollowUp(text: string): boolean {
  const t = normalize(text);
  if (DEICTIC_NEEDLES.some((n) => t.includes(n))) return true;
  if (t.split(" ").length <= 6 && /\b(ese|esa|este|esta)\b/.test(t)) return true;
  return false;
}

export function isShortRecommendationRejection(text: string): boolean {
  return SHORT_REJECTION.has(normalize(text));
}

export function isCatalogGroundedFollowUp(text: string): boolean {
  return (
    isProductSpecQuestion(text) ||
    isProductDeicticFollowUp(text) ||
    isShortRecommendationRejection(text)
  );
}

export function resolveFocusedProduct(input: {
  latestUserText: string;
  conversationBlob: string;
  lastProductIds?: string[];
}): Product | null {
  const latest = input.latestUserText.trim();
  const blob = input.conversationBlob.trim();
  const lastIds = input.lastProductIds ?? [];

  const namedNow = resolveMentionedProducts(latest, { limit: 3 });
  if (namedNow.length === 1) return namedNow[0]!;
  if (namedNow.length > 1 && !isCatalogGroundedFollowUp(latest)) {
    return namedNow[0] ?? null;
  }

  const namedInThread = resolveMentionedProducts(blob, { limit: 3 });
  const threadWinner =
    namedInThread.length === 1
      ? namedInThread[0]!
      : namedInThread.find((p) => isCompleteLaptop(p)) ?? namedInThread[0];

  if (isCatalogGroundedFollowUp(latest) && threadWinner) {
    return threadWinner;
  }

  if (lastIds.length === 1) {
    const anchored = getRuntimeProductBySlug(lastIds[0]!);
    if (anchored && isCatalogGroundedFollowUp(latest)) return anchored;
    if (anchored && namedNow.length === 0 && latest.split(/\s+/).length <= 8) {
      return anchored;
    }
  }

  if (threadWinner && isCatalogGroundedFollowUp(latest)) return threadWinner;

  if (namedNow.length === 1) return namedNow[0]!;
  return threadWinner ?? null;
}

export function lastProductIdsConflictWithFocus(
  lastProductIds: string[] | undefined,
  focused: Product | null
): boolean {
  if (!focused || !lastProductIds || lastProductIds.length === 0) return false;
  if (lastProductIds.length === 1 && lastProductIds[0] === focused.slug) {
    return false;
  }
  const lastCats = lastProductIds
    .map((slug) => getRuntimeProductBySlug(slug)?.category)
    .filter((c): c is string => Boolean(c));
  if (lastCats.some((c) => c !== focused.category)) return true;
  return !lastProductIds.includes(focused.slug) && lastProductIds.length >= 2;
}
