/**
 * Match a specific spare/part request against catalog SKUs.
 * Prevents dumping an unrelated category (pads, etc.) when the client
 * asked for a charger, battery or electrically-spec'd accessory.
 */
import { visualTypeOf, type NamedCatalogItem } from "@/lib/catalog/productKind";
import type { VisualType } from "@/lib/catalog/productVisualType";

export type SpareKind = "charger" | "battery";

export interface CatalogFitItem extends NamedCatalogItem {
  specsHighlight?: readonly string[];
  verdict?: string;
}

const STOP = new Set([
  "hola",
  "busco",
  "necesito",
  "quiero",
  "para",
  "una",
  "unos",
  "unas",
  "este",
  "esta",
  "como",
  "tiene",
  "tienen",
  "monitor",
  "portatil",
  "laptop",
  "equipo",
]);

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ª/g, "a")
    .replace(/\s+/g, " ")
    .trim();
}

function productBag(product: CatalogFitItem): string {
  return normalize(
    [
      product.name,
      product.brand ?? "",
      product.verdict ?? "",
      ...(product.specsHighlight ?? []),
    ].join(" ")
  );
}

/** Volts like 12V / 19.5V. Ignores "12VA" (Intel gen) and bare numbers. */
export function extractVolts(text: string): number | null {
  const t = normalize(text);
  const match = t.match(/(\d+(?:[.,]\d+)?)\s*v(?:oltios?)?\b/);
  if (!match) return null;
  const n = Number(match[1]!.replace(",", "."));
  return Number.isFinite(n) && n >= 5 && n <= 48 ? n : null;
}

export function extractAmps(text: string): number | null {
  const t = normalize(text);
  const match = t.match(/(\d+(?:[.,]\d+)?)\s*a(?:mp(?:erios?)?)?\b/);
  if (!match) return null;
  const n = Number(match[1]!.replace(",", "."));
  return Number.isFinite(n) && n > 0 && n <= 20 ? n : null;
}

export function requestedSpareKind(text: string): SpareKind | null {
  const t = normalize(text);
  if (/\bcargador\b|\bcharger\b/.test(t)) {
    return "charger";
  }
  if (/\bbateria\b|\bbaterias\b/.test(t) && /\b(de|para)\b/.test(t)) {
    return "battery";
  }
  return null;
}

/** Named model + electrical spec, or a spare aimed at a concrete device. */
export function isSpecificAssortmentQuery(text: string): boolean {
  const t = normalize(text);
  const spare = requestedSpareKind(t);
  if (!spare) return false;
  if (extractVolts(t) != null || extractAmps(t) != null) return true;
  if (/\b(janus|jyr|hp|dell|lenovo|asus|acer|msi|samsung|lg|aoc)\b/.test(t)) {
    return true;
  }
  return /\b(para|de)\s+(monitor|tv|pantalla|portatil|laptop)\b/.test(t);
}

function kindMatches(product: CatalogFitItem, kind: SpareKind): boolean {
  const visual: VisualType = visualTypeOf(product);
  if (kind === "charger") {
    return visual === "charger" || /\bcargador\b/.test(normalize(product.name));
  }
  return visual === "battery" || /\bbateria\b/.test(normalize(product.name));
}

function voltsCompatible(queryV: number | null, productV: number | null): boolean {
  if (queryV == null || productV == null) return true;
  return Math.abs(queryV - productV) < 0.35;
}

function ampsCompatible(queryA: number | null, productA: number | null): boolean {
  if (queryA == null || productA == null) return true;
  // A charger may supply equal or slightly higher current.
  return productA + 0.05 >= queryA && productA <= queryA * 2.2;
}

function distinctiveTokens(text: string): string[] {
  const t = normalize(text);
  const tokens = new Set<string>();
  const volts = extractVolts(t);
  const amps = extractAmps(t);
  if (volts != null) tokens.add(`${volts}v`);
  if (amps != null) tokens.add(`${amps}a`);
  for (const word of t.split(/[^a-z0-9]+/)) {
    if (word.length < 4 || STOP.has(word)) continue;
    tokens.add(word);
  }
  return [...tokens];
}

/**
 * SKUs that can actually serve the request.
 * Empty means: do not recommend substitutes from another family.
 */
export function productsFittingQuery<T extends CatalogFitItem>(
  products: readonly T[],
  text: string
): T[] {
  const kind = requestedSpareKind(text);
  if (!kind) return [...products];

  const queryV = extractVolts(text);
  const queryA = extractAmps(text);
  const tokens = distinctiveTokens(text);
  const specific = isSpecificAssortmentQuery(text);

  const scored: Array<{ item: T; score: number }> = [];
  for (const item of products) {
    if (!kindMatches(item, kind)) continue;
    const bag = productBag(item);
    const productV = extractVolts(bag);
    const productA = extractAmps(bag);
    if (!voltsCompatible(queryV, productV)) continue;
    if (!ampsCompatible(queryA, productA)) continue;

    if (queryV != null && productV == null) {
      const brandish = tokens.filter(
        (token) =>
          !/^\d/.test(token) &&
          token !== "cargador" &&
          token !== "bateria" &&
          token !== "charger" &&
          token !== "adaptador"
      );
      if (!brandish.some((token) => bag.includes(token))) continue;
    }

    let score = 12;
    if (queryV != null && productV != null) score += 24;
    if (queryA != null && productA != null) score += 10;
    for (const token of tokens) {
      if (bag.includes(token)) score += 6;
    }

    scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score);
  const minScore = specific ? 18 : 12;
  return scored.filter((row) => row.score >= minScore).map((row) => row.item);
}

export function spareMatchIntro(count: number): string {
  if (count === 1) {
    return "Encontré una opción en catálogo que puede servir para ese recambio.";
  }
  return `Encontré ${count} opciones que calzan con lo que pedís. Te dejo las más cercanas para que compares.`;
}

export function specificUnavailableCopy(text: string): string {
  const t = normalize(text);
  const volts = extractVolts(t);
  const amps = extractAmps(t);
  const kind = requestedSpareKind(t);
  const label =
    kind === "battery"
      ? "esa batería"
      : kind === "charger"
        ? "ese cargador"
        : "ese recambio";

  const specBits = [
    /\bjanus\b/.test(t) ? "Janus" : null,
    volts != null ? `${volts}V` : null,
    amps != null ? `${String(amps).replace(".", ",")}A` : null,
  ].filter(Boolean);

  const spec = specBits.length > 0 ? ` (${specBits.join(" / ")})` : "";

  return [
    `Ahora mismo no tenemos ${label}${spec} en el catálogo.`,
    "No te voy a recomendar otra cosa que no sirva para ese equipo. Si cambia el conector o las especificaciones, contame y lo revisamos.",
  ].join("\n\n");
}
