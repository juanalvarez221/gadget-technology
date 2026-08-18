/**
 * Presupuesto en COP desde lenguaje natural.
 * Soporta tope único y rangos (“entre 2 y 4 millones”).
 */

export interface BudgetRange {
  /** Piso del rango, si lo dijeron. */
  min: number | null;
  /** Tope (siempre presente si hay señal de presupuesto). */
  max: number;
}

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function parseAmount(raw: string, unit: "million" | "thousand" | "plain"): number | null {
  const n = Number(raw.replace(",", "."));
  if (Number.isNaN(n) || n <= 0) return null;
  if (unit === "million") return Math.round(n * 1_000_000);
  if (unit === "thousand") return Math.round(n * 1_000);
  return Math.round(n);
}

function parseLooseAmount(raw: string, inheritedUnit: "million" | "thousand" | null): number | null {
  const token = raw.trim();
  const million = token.match(/^(\d+(?:[.,]\d+)?)\s*(millones|millon|mills?|m)$/);
  if (million) return parseAmount(million[1]!, "million");
  const thousand = token.match(/^(\d+(?:[.,]\d+)?)\s*(mil|k)$/);
  if (thousand) return parseAmount(thousand[1]!, "thousand");
  const plain = token.match(/^(\d+(?:[.,]\d+)?)$/);
  if (plain && inheritedUnit) return parseAmount(plain[1]!, inheritedUnit);
  return parseCurrency(token);
}

function parseCurrency(fragment: string): number | null {
  const currencyMatch = fragment.match(/\$?\s*(\d{1,3}(?:[.\s]\d{3})+|\d{4,})/);
  if (!currencyMatch) return null;
  const n = Number(currencyMatch[1]!.replace(/[.\s]/g, ""));
  if (Number.isNaN(n) || n < 50_000) return null;
  return n;
}

function asRange(a: number, b: number): BudgetRange {
  return { min: Math.min(a, b), max: Math.max(a, b) };
}

/** Extrae rango si hay dos cifras; si no, solo tope. */
export function extractBudgetRange(text: string): BudgetRange | null {
  const t = normalize(text);

  const rangeMillion = t.match(
    /(?:entre|de)\s+(\d+(?:[.,]\d+)?)\s*(millones|millon|mills?|m)?\s*(?:y|a|-|–)\s+(\d+(?:[.,]\d+)?)\s*(millones|millon|mills?|m)\b/
  );
  if (rangeMillion) {
    const unitA = rangeMillion[2] ? "million" : "million";
    const a = parseAmount(rangeMillion[1]!, unitA);
    const b = parseAmount(rangeMillion[3]!, "million");
    if (a != null && b != null) return asRange(a, b);
  }

  const rangeGeneric = t.match(
    /(?:entre|de)\s+(\d+(?:[.,]\d+)?(?:\s*(?:millones|millon|mills?|m|mil|k))?)\s*(?:y|a|-|–)\s+(\d+(?:[.,]\d+)?(?:\s*(?:millones|millon|mills?|m|mil|k))?)/
  );
  if (rangeGeneric) {
    const rightUnit = /millones|millon|mills?|\bm\b/.test(rangeGeneric[2]!)
      ? "million"
      : /mil|\bk\b/.test(rangeGeneric[2]!)
        ? "thousand"
        : null;
    const a = parseLooseAmount(rangeGeneric[1]!, rightUnit);
    const b = parseLooseAmount(rangeGeneric[2]!, rightUnit);
    if (a != null && b != null && a !== b) return asRange(a, b);
  }

  const dashMillion = t.match(
    /(\d+(?:[.,]\d+)?)\s*[-–]\s*(\d+(?:[.,]\d+)?)\s*(millones|millon|mills?|m)\b/
  );
  if (dashMillion) {
    const a = parseAmount(dashMillion[1]!, "million");
    const b = parseAmount(dashMillion[2]!, "million");
    if (a != null && b != null) return asRange(a, b);
  }

  const millionMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(millones|millon|mills?|m)\b/);
  if (millionMatch) {
    const n = parseAmount(millionMatch[1]!, "million");
    if (n != null) return { min: null, max: n };
  }

  const milMatch = t.match(/(\d+(?:[.,]\d+)?)\s*(mil|k)\b/);
  if (milMatch) {
    const n = parseAmount(milMatch[1]!, "thousand");
    if (n != null) return { min: null, max: n };
  }

  const currency = parseCurrency(t);
  if (currency != null) return { min: null, max: currency };

  return null;
}

/** Tope en COP (el techo del rango, o la única cifra). */
export function extractBudget(text: string): number | null {
  return extractBudgetRange(text)?.max ?? null;
}
