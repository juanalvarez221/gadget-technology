/**
 * Pure inventory rules shared by the admin write path and unit tests.
 * Available stock = on_hand - reserved; on_hand may never drop below reserved.
 */

export type InventoryMathError =
  | "invalid_on_hand"
  | "below_reserved"
  | "invalid_delta";

export function parseNonNegativeInt(value: unknown): number | null {
  if (typeof value === "number" && Number.isInteger(value) && value >= 0) {
    return value;
  }
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value.trim());
    if (Number.isInteger(n) && n >= 0) return n;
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

/** One line: `slug,on_hand` — header optional. */
export function parseInventoryCsvLine(
  line: string
): { slug: string; onHand: number } | null {
  const trimmed = line.trim();
  if (!trimmed || trimmed.startsWith("#")) return null;
  const lower = trimmed.toLowerCase();
  if (lower === "slug,on_hand" || lower === "slug,onhand") return null;

  const parts = trimmed.split(/[,;\t]/).map((p) => p.trim());
  if (parts.length < 2) return null;
  const slug = parts[0];
  const onHand = parseNonNegativeInt(parts[1]);
  if (!slug || onHand === null) return null;
  return { slug, onHand };
}

export function parseInventoryCsv(text: string): Array<{ slug: string; onHand: number }> {
  const rows: Array<{ slug: string; onHand: number }> = [];
  const seen = new Set<string>();
  for (const line of text.split(/\r?\n/)) {
    const parsed = parseInventoryCsvLine(line);
    if (!parsed) continue;
    if (seen.has(parsed.slug)) continue;
    seen.add(parsed.slug);
    rows.push(parsed);
  }
  return rows;
}
