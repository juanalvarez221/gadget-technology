/**
 * Pure Eleventa catalog row parsing (CSV/TSV/;). Safe for unit tests.
 * Handles Colombian Excel exports: `$150.000,00`, `10,00`, delimiter `;`.
 */

export interface EleventaCatalogRow {
  sku: string;
  name: string;
  priceCop: number | null;
  costCop: number | null;
  stock: number;
}

type Delimiter = "," | ";" | "\t";

function sanitize(cell: string): string {
  return cell.replace(/^\uFEFF/, "").trim();
}

function splitDelimitedLine(line: string, delimiter: Delimiter): string[] {
  if (delimiter === "\t") return line.split("\t").map(sanitize);
  const cells: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      cells.push(sanitize(cur));
      cur = "";
      continue;
    }
    cur += ch;
  }
  cells.push(sanitize(cur));
  return cells;
}

function detectDelimiter(headerLine: string): Delimiter {
  if (headerLine.includes("\t")) return "\t";
  const semis = (headerLine.match(/;/g) ?? []).length;
  const commas = (headerLine.match(/,/g) ?? []).length;
  return semis > commas ? ";" : ",";
}

function normalizeHeader(h: string): string {
  let n = h
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\uFFFD/g, "") // UTF-8 misread of Latin-1 accents
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
  // Common mojibake from Excel ANSI (.xlsx→csv) read as UTF-8: Código → c_digo
  if (n === "c_digo" || n === "cdigo") n = "codigo";
  if (n === "inv_m_nimo" || n === "inv_mnimo") n = "inv_minimo";
  if (n === "inv_m_ximo" || n === "inv_mximo") n = "inv_maximo";
  return n;
}

/**
 * Parse ES-CO / Eleventa numbers: `$150.000,00` → 150000, `10,00` → 10.
 * Also accepts plain `89000` and US-ish `89000.5`.
 */
export function parseEleventaNumber(raw: string): number | null {
  const s = sanitize(raw).replace(/[$€\s]/g, "");
  if (!s || s === "-" || /^n\/?a$/i.test(s)) return null;

  let normalized = s;
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    // $150.000,00 → 150000.00
    normalized = s.replace(/\./g, "").replace(",", ".");
  } else if (hasComma) {
    // 10,00 or 150.000 written wrongly as 150000,00
    normalized = s.replace(",", ".");
  } else if (hasDot) {
    // Ambiguous: 150.000 (thousands) vs 150.5 (decimal)
    const parts = s.split(".");
    const last = parts[parts.length - 1] ?? "";
    if (parts.length > 2 || (parts.length === 2 && last.length === 3 && /^\d+$/.test(last))) {
      normalized = s.replace(/\./g, "");
    }
  }

  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  return n;
}

const SKU_ALIASES = new Set([
  "sku",
  "codigo",
  "codigo_producto",
  "clave",
  "code",
  "id",
]);
const NAME_ALIASES = new Set([
  "name",
  "nombre",
  "descripcion",
  "producto",
  "product",
]);
/** Prefer sale price; never match cost/wholesale alone. */
const PRICE_ALIASES = new Set([
  "price",
  "precio",
  "precio_venta",
  "price_cop",
  "importe",
  "p_venta",
  "pventa",
  "venta",
]);
const COST_ALIASES = new Set([
  "p_costo",
  "pcosto",
  "costo",
  "precio_compra",
  "precio_costo",
  "cost",
  "cost_cop",
  "purchase_price",
]);
const STOCK_ALIASES = new Set([
  "stock",
  "existencia",
  "existencias",
  "cantidad",
  "qty",
  "on_hand",
  "inventario",
]);

function findCol(headers: string[], aliases: Set<string>): number {
  return headers.findIndex((h) => aliases.has(normalizeHeader(h)));
}

function looksLikeBarcode(value: string): boolean {
  return /^\d{8,}$/.test(value);
}

export function parseEleventaCatalogText(text: string): EleventaCatalogRow[] {
  const lines = text
    .replace(/\r\n/g, "\n")
    .replace(/\r/g, "\n")
    .split("\n")
    .map((l) => l.trimEnd())
    .filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];

  const delimiter = detectDelimiter(lines[0]!);
  const headers = splitDelimitedLine(lines[0]!, delimiter);
  const skuIdx = findCol(headers, SKU_ALIASES);
  const nameIdx = findCol(headers, NAME_ALIASES);
  const priceIdx = findCol(headers, PRICE_ALIASES);
  const costIdx = findCol(headers, COST_ALIASES);
  const stockIdx = findCol(headers, STOCK_ALIASES);

  if (skuIdx < 0 || nameIdx < 0 || stockIdx < 0) {
    throw new Error(
      "CSV Eleventa: faltan columnas obligatorias (código/sku, nombre, stock)."
    );
  }

  const out: EleventaCatalogRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cells = splitDelimitedLine(lines[i]!, delimiter);
    const sku = sanitize(cells[skuIdx] ?? "");
    let name = sanitize(cells[nameIdx] ?? "");
    if (!sku) continue;
    // Eleventa a veces pone el EAN en "Producto" y la descripción en "Código".
    if ((!name || looksLikeBarcode(name)) && !looksLikeBarcode(sku)) {
      name = sku;
    }
    if (!name) continue;

    const stockNum = parseEleventaNumber(cells[stockIdx] ?? "0");
    if (stockNum == null || stockNum < 0) continue;
    const stock = Math.floor(stockNum);

    let priceCop: number | null = null;
    if (priceIdx >= 0) {
      const p = parseEleventaNumber(cells[priceIdx] ?? "");
      if (p != null && p >= 0) priceCop = Math.round(p);
    }
    let costCop: number | null = null;
    if (costIdx >= 0) {
      const c = parseEleventaNumber(cells[costIdx] ?? "");
      if (c != null && c >= 0) costCop = Math.round(c);
    }
    out.push({
      sku: sku.slice(0, 80),
      name: name.slice(0, 200),
      priceCop,
      costCop,
      stock,
    });
  }
  return out;
}
