/**
 * Pure inventory rules + tabular import parsing (CSV / TSV / JSON).
 * Excel workbook parsing lives in inventoryImportParse.server.ts (needs exceljs).
 */

export type InventoryMathError =
  | "invalid_on_hand"
  | "below_reserved"
  | "invalid_delta";

export type InventoryImportMode = "set" | "delta";

export interface InventoryImportRawRow {
  /** Original row number in the source (1-based, includes header if present). */
  sourceRow: number;
  key: string;
  keyKind: "slug" | "sku" | "unknown";
  quantity: number;
  mode: InventoryImportMode;
}

export const INVENTORY_IMPORT_LIMITS = {
  maxBytes: 1_500_000,
  maxRows: 2_000,
  maxKeyLength: 200,
  maxQuantity: 1_000_000,
} as const;

const KEY_ALIASES = new Set([
  "slug",
  "sku",
  "product_slug",
  "product-slug",
  "productsku",
  "product_sku",
  "codigo",
  "código",
  "code",
  "ref",
  "referencia",
]);

const QTY_ALIASES = new Set([
  "on_hand",
  "onhand",
  "stock",
  "qty",
  "quantity",
  "cantidad",
  "bodega",
  "disponible",
  "units",
  "unidades",
]);

const DELTA_ALIASES = new Set([
  "delta",
  "ajuste",
  "change",
  "diff",
  "variation",
  "variacion",
  "variación",
]);

export function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const cleaned = value.trim().replace(/,/g, "");
    const n = Number(cleaned);
    if (Number.isInteger(n) && n >= 0) return n;
  }
  return null;
}

export function parseSignedInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const cleaned = value.trim().replace(/,/g, "");
    const n = Number(cleaned);
    if (Number.isInteger(n)) return n;
  }
  return null;
}

export function validateOnHandAgainstReserved(
  onHand: number,
  reserved: number
): InventoryMathError | null {
  if (!Number.isInteger(onHand) || onHand < 0) return "invalid_on_hand";
  if (!Number.isInteger(reserved) || reserved < 0) return "invalid_on_hand";
  if (onHand < reserved) return "below_reserved";
  return null;
}

export function applyDelta(
  onHand: number,
  reserved: number,
  delta: number
): { ok: true; next: number } | { ok: false; reason: InventoryMathError } {
  if (!Number.isInteger(delta)) return { ok: false, reason: "invalid_delta" };
  const next = onHand + delta;
  const err = validateOnHandAgainstReserved(next, reserved);
  if (err) return { ok: false, reason: err };
  return { ok: true, next };
}

/** Strip Excel formula / injection prefixes from cell text. */
export function sanitizeImportCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let text = String(value).trim().replace(/\0/g, "");
  if (text.startsWith('"') && text.endsWith('"')) {
    text = text.slice(1, -1).trim();
  }
  // Keep signed integers (deltas). Strip formula injection otherwise.
  if (/^[+-]?\d+$/.test(text)) return text;
  while (/^[=+\-@\t\r]/.test(text)) {
    text = text.slice(1).trim();
  }
  return text;
}

function normalizeHeader(value: string): string {
  return sanitizeImportCell(value)
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/[\s-]+/g, "_");
}

function detectDelimiter(sample: string): "," | ";" | "\t" {
  const first = sample.split(/\r?\n/).find((l) => l.trim()) ?? "";
  const tabs = (first.match(/\t/g) ?? []).length;
  const semis = (first.match(/;/g) ?? []).length;
  const commas = (first.match(/,/g) ?? []).length;
  if (tabs >= semis && tabs >= commas && tabs > 0) return "\t";
  if (semis > commas) return ";";
  return ",";
}

function splitDelimitedLine(line: string, delimiter: "," | ";" | "\t"): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i += 1) {
    const ch = line[i]!;
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') {
        cur += '"';
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
      continue;
    }
    if (ch === delimiter && !inQuotes) {
      out.push(sanitizeImportCell(cur));
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(sanitizeImportCell(cur));
  return out;
}

function classifyKey(header: string | null, rawKey: string): "slug" | "sku" | "unknown" {
  if (header === "sku" || header === "product_sku" || header === "productsku") {
    return "sku";
  }
  if (
    header === "slug" ||
    header === "product_slug" ||
    header === "product-slug"
  ) {
    return "slug";
  }
  // Heuristic: SKUs often have mixed case alphanumerics without looking like slugs
  if (/^[A-Z0-9][A-Z0-9._-]{1,64}$/.test(rawKey) && !rawKey.includes(" ")) {
    return "sku";
  }
  if (/^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(rawKey)) return "slug";
  return "unknown";
}

function pushRow(
  rows: InventoryImportRawRow[],
  seen: Set<string>,
  sourceRow: number,
  keyRaw: string,
  qtyRaw: string,
  mode: InventoryImportMode,
  keyHeader: string | null
): void {
  const key = sanitizeImportCell(keyRaw);
  if (!key || key.length > INVENTORY_IMPORT_LIMITS.maxKeyLength) return;

  const quantity =
    mode === "delta" ? parseSignedInt(qtyRaw) : parseNonNegativeInt(qtyRaw);
  if (quantity === null) return;
  if (Math.abs(quantity) > INVENTORY_IMPORT_LIMITS.maxQuantity) return;

  const dedupe = `${mode}:${key.toLowerCase()}`;
  if (seen.has(dedupe)) return;
  seen.add(dedupe);

  rows.push({
    sourceRow,
    key,
    keyKind: classifyKey(keyHeader, key),
    quantity,
    mode,
  });
}

/**
 * Parse delimited text (CSV/TSV). Supports headered files with flexible column
 * names, or headerless `key,qty` rows. Optional `delta` column overrides mode.
 */
export function parseInventoryDelimited(
  text: string,
  defaultMode: InventoryImportMode = "set"
): InventoryImportRawRow[] {
  const cleaned = text.replace(/^\uFEFF/, "");
  if (!cleaned.trim()) return [];

  const delimiter = detectDelimiter(cleaned);
  const lines = cleaned.split(/\r?\n/);
  const rows: InventoryImportRawRow[] = [];
  const seen = new Set<string>();

  let keyIdx = 0;
  let qtyIdx = 1;
  let deltaIdx = -1;
  let keyHeader: string | null = null;
  let start = 0;

  const firstParts = splitDelimitedLine(lines.find((l) => l.trim()) ?? "", delimiter);
  const normalized = firstParts.map(normalizeHeader);
  const looksLikeHeader =
    normalized.some((h) => KEY_ALIASES.has(h)) ||
    normalized.some((h) => QTY_ALIASES.has(h)) ||
    normalized.some((h) => DELTA_ALIASES.has(h));

  if (looksLikeHeader) {
    keyIdx = normalized.findIndex((h) => KEY_ALIASES.has(h));
    qtyIdx = normalized.findIndex((h) => QTY_ALIASES.has(h));
    deltaIdx = normalized.findIndex((h) => DELTA_ALIASES.has(h));
    if (keyIdx < 0) keyIdx = 0;
    if (qtyIdx < 0 && deltaIdx < 0) qtyIdx = Math.min(1, firstParts.length - 1);
    keyHeader = normalized[keyIdx] ?? null;
    start = lines.findIndex((l) => l.trim()) + 1;
  }

  for (let i = start; i < lines.length; i += 1) {
    const line = lines[i]!;
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const parts = splitDelimitedLine(line, delimiter);
    if (parts.length < 2 && deltaIdx < 0) continue;

    const key = parts[keyIdx] ?? "";
    if (deltaIdx >= 0 && parts[deltaIdx] !== undefined && parts[deltaIdx] !== "") {
      pushRow(rows, seen, i + 1, key, parts[deltaIdx]!, "delta", keyHeader);
      continue;
    }
    const qty = parts[qtyIdx] ?? parts[1] ?? "";
    pushRow(rows, seen, i + 1, key, qty, defaultMode, keyHeader);

    if (rows.length >= INVENTORY_IMPORT_LIMITS.maxRows) break;
  }

  return rows;
}

/** Legacy helper used by older CSV paste path. */
export function parseInventoryCsvLine(
  line: string
): { slug: string; onHand: number } | null {
  const rows = parseInventoryDelimited(line, "set");
  const row = rows[0];
  if (!row || row.mode !== "set") return null;
  return { slug: row.key, onHand: row.quantity };
}

export function parseInventoryCsv(
  text: string
): Array<{ slug: string; onHand: number }> {
  return parseInventoryDelimited(text, "set")
    .filter((r) => r.mode === "set")
    .map((r) => ({ slug: r.key, onHand: r.quantity }));
}

export function parseInventoryJson(
  text: string,
  defaultMode: InventoryImportMode = "set"
): InventoryImportRawRow[] {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return [];
  }

  const list = Array.isArray(data)
    ? data
    : data &&
        typeof data === "object" &&
        Array.isArray((data as { rows?: unknown }).rows)
      ? (data as { rows: unknown[] }).rows
      : null;
  if (!list) return [];

  const rows: InventoryImportRawRow[] = [];
  const seen = new Set<string>();

  for (let i = 0; i < list.length; i += 1) {
    const item = list[i];
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const key = sanitizeImportCell(
      rec.slug ?? rec.sku ?? rec.code ?? rec.referencia ?? rec.ref ?? ""
    );
    const hasDelta =
      rec.delta !== undefined ||
      rec.ajuste !== undefined ||
      rec.change !== undefined;
    const mode: InventoryImportMode = hasDelta ? "delta" : defaultMode;
    const qtyRaw = hasDelta
      ? (rec.delta ?? rec.ajuste ?? rec.change)
      : (rec.on_hand ?? rec.onHand ?? rec.stock ?? rec.qty ?? rec.cantidad);

    const keyKind: InventoryImportRawRow["keyKind"] =
      rec.sku !== undefined && rec.slug === undefined
        ? "sku"
        : rec.slug !== undefined
          ? "slug"
          : "unknown";

    pushRow(
      rows,
      seen,
      i + 1,
      key,
      String(qtyRaw ?? ""),
      mode,
      keyKind === "sku" ? "sku" : keyKind === "slug" ? "slug" : null
    );
    if (rows.length >= INVENTORY_IMPORT_LIMITS.maxRows) break;
  }

  return rows;
}
