import { describe, expect, it } from "vitest";
import { formatMoney, parseCopInput } from "@/lib/formatMoney";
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

  it("parses exact COP amounts, including Colombian thousands", () => {
    expect(parseCopInput("274230")).toBe(274230);
    expect(parseCopInput("274.230")).toBe(274230);
    expect(parseCopInput("$ 1.890.000")).toBe(1_890_000);
    expect(parseCopInput("198500")).toBe(198500);
    expect(parseCopInput("")).toBeNull();
    expect(Number.isNaN(parseCopInput("-1"))).toBe(true);
  });
});
