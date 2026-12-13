/** Formato COP. preparado para conectar precios reales desde MedusaJS */
export function formatMoney(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

/**
 * Parsea un monto COP tal como lo escribe ops o Excel Colombia:
 * `274230`, `274.230`, `$ 1.890.000`, `150000,00`.
 * No redondea a miles: 274230 queda 274230.
 */
export function parseCopInput(raw: string): number | null {
  const s = raw.trim().replace(/[$€\s]/g, "");
  if (!s || s === "-" || /^n\/?a$/i.test(s)) return null;

  let normalized = s;
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    normalized = s.replace(/\./g, "").replace(",", ".");
  } else if (hasComma) {
    const parts = s.split(",");
    const last = parts[parts.length - 1] ?? "";
    if (parts.length > 2 || (parts.length === 2 && last.length === 3 && /^\d+$/.test(last))) {
      normalized = s.replace(/,/g, "");
    } else {
      normalized = s.replace(",", ".");
    }
  } else if (hasDot) {
    const parts = s.split(".");
    const last = parts[parts.length - 1] ?? "";
    if (parts.length > 2 || (parts.length === 2 && last.length === 3 && /^\d+$/.test(last))) {
      normalized = s.replace(/\./g, "");
    }
  }

  const n = Number(normalized);
  if (!Number.isFinite(n)) return null;
  if (n < 0) return Number.NaN;
  return Math.round(n);
}
