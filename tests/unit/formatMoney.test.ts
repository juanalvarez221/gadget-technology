import { describe, expect, it } from "vitest";
import { formatMoney } from "@/lib/formatMoney";
import { assertIntegerCop, formatCop } from "@/test/fixtures/money";

describe("formatMoney (COP / es-CO)", () => {
  it("formats integer COP without decimal fraction", () => {
    assertIntegerCop(4_500_000);
    const formatted = formatMoney(4_500_000);
    expect(formatted).toBe(formatCop(4_500_000));
    expect(formatted).toMatch(/4/);
    expect(formatted).toMatch(/500/);
    expect(formatted).not.toMatch(/,\d{2}$/);
  });

  it("formats zero", () => {
    expect(formatMoney(0)).toBe(formatCop(0));
  });
});
