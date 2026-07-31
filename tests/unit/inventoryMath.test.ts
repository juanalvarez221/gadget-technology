import { describe, expect, it } from "vitest";
import {
  applyDelta,
  parseInventoryCsv,
  parseInventoryCsvLine,
  parseInventoryDelimited,
  parseInventoryJson,
  parseNonNegativeInt,
  sanitizeImportCell,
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

  it("sanitizes formula injection", () => {
    expect(sanitizeImportCell("=cmd|'/c calc'!A0")).toBe("cmd|'/c calc'!A0");
    expect(sanitizeImportCell("+2+3")).toBe("2+3");
    expect(sanitizeImportCell("@SUM(A1)")).toBe("SUM(A1)");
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

  it("parses semicolon CSV with Spanish aliases", () => {
    const rows = parseInventoryDelimited(
      "referencia;cantidad\nSKU-99;12\n",
      "set"
    );
    expect(rows).toEqual([
      {
        sourceRow: 2,
        key: "SKU-99",
        keyKind: "sku",
        quantity: 12,
        mode: "set",
      },
    ]);
  });

  it("parses TSV delta column", () => {
    const rows = parseInventoryDelimited(
      "sku\tdelta\nABC-1\t-3\n",
      "set"
    );
    expect(rows[0]).toMatchObject({
      key: "ABC-1",
      quantity: -3,
      mode: "delta",
    });
  });

  it("parses JSON array with onHand / delta", () => {
    expect(
      parseInventoryJson(
        JSON.stringify([
          { slug: "prod-a", onHand: 4 },
          { sku: "X1", delta: 2 },
        ])
      )
    ).toEqual([
      {
        sourceRow: 1,
        key: "prod-a",
        keyKind: "slug",
        quantity: 4,
        mode: "set",
      },
      {
        sourceRow: 2,
        key: "X1",
        keyKind: "sku",
        quantity: 2,
        mode: "delta",
      },
    ]);
  });
});
