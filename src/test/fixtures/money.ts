/** COP formatting helpers — locale es-CO, no Date.now in asserts. */
export function formatCop(value: number): string {
  return new Intl.NumberFormat("es-CO", {
    style: "currency",
    currency: "COP",
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(value);
}

export function assertIntegerCop(value: number) {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`Expected non-negative integer COP, got ${value}`);
  }
}
