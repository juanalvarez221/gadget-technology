import { describe, expect, it } from "vitest";
import {
  applyDelta,
  parseInventoryCsv,
  parseInventoryCsvLine,
  parseNonNegativeInt,
  validateOnHandAgainstReserved,
} from "@/modules/admin/inventory/inventoryMath";

describe("inventoryMath", () => {
  it("parses non-negative integers", () => {
    expect(parseNonNegativeInt("12")).toBe(12);
    expect(parseNonNegativeInt(0)).toBe(0);
    expect(parseNonNegativeInt("-1")).toBeNull();
    expect(parseNonNegativeInt("1.5")).toBeNull();
  });

  it("rejects on_hand below reserved", () => {
    expect(validateOnHandAgainstReserved(5, 3)).toBeNull();
    expect(validateOnHandAgainstReserved(2, 3)).toBe("below_reserved");
  });

  it("applies deltas safely", () => {
    expect(applyDelta(10, 2, -3)).toEqual({ ok: true, next: 7 });
    expect(applyDelta(10, 8, -3)).toEqual({
      ok: false,
      reason: "below_reserved",
    });
  });

  it("parses CSV lines and skips headers", () => {
    expect(parseInventoryCsvLine("slug,on_hand")).toBeNull();
    expect(parseInventoryCsvLine("logitech-g203,25")).toEqual({
      slug: "logitech-g203",
      onHand: 25,
    });
    expect(
      parseInventoryCsv("slug,on_hand\na,1\na,9\nb,2\n# comment\n")
    ).toEqual([
      { slug: "a", onHand: 1 },
      { slug: "b", onHand: 2 },
    ]);
  });
});
