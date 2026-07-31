export const fixtureCartLines = [
  {
    slug: "fixture-laptop-gaming",
    name: "Portátil Fixture Gaming 15",
    qty: 1,
    price: 4_500_000,
  },
  {
    slug: "fixture-monitor-144",
    name: "Monitor Fixture 27 144Hz",
    qty: 1,
    price: 980_000,
  },
] as const;

export function cartSubtotal(
  lines: ReadonlyArray<{ qty: number; price: number }> = fixtureCartLines
) {
  return lines.reduce((sum, line) => sum + line.qty * line.price, 0);
}
