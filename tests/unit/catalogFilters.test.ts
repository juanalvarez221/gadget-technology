import { describe, expect, it } from "vitest";
import {
  createDefaultFilters,
  filterProducts,
  sanitizeFilters,
  getBrandsForScope,
  getBudgetCapForScope,
} from "@/lib/catalogFilters";
import { products } from "@/data/products";
import { belongsInStorefrontCategory } from "@/lib/catalog/productKind";

describe("catalogFilters", () => {
  it("creates default filters for a category scope", () => {
    const filters = createDefaultFilters("portatiles", "");
    expect(filters.category).toBe("portatiles");
    expect(filters.budgetMax).toBe(0);
    expect(filters.brand).toBe("");
  });

  it("filters by budget and brand without inventing products", () => {
    const brands = getBrandsForScope("portatiles", products);
    expect(brands.length).toBeGreaterThan(0);
    const budgetCap = getBudgetCapForScope("portatiles", products);
    const filters = sanitizeFilters(
      {
        ...createDefaultFilters("portatiles"),
        budgetMax: Math.min(budgetCap, 5_000_000),
        brand: brands[0]!,
      },
      "portatiles",
      products
    );
    const result = filterProducts(filters, products);
    expect(result.every((p) => belongsInStorefrontCategory(p, "portatiles"))).toBe(true);
    expect(
      result.every(
        (p) => !/bater[ií]a|battery|cargador|charger/i.test(p.name)
      )
    ).toBe(true);
    if (filters.budgetMax > 0) {
      expect(result.every((p) => p.price <= filters.budgetMax)).toBe(true);
    }
    expect(result.every((p) => p.brand === brands[0])).toBe(true);
  });

  it("applies search text against the scoped catalog", () => {
    const filters = sanitizeFilters(
      { ...createDefaultFilters("all"), search: "logitech" },
      "all",
      products
    );
    const result = filterProducts(filters, products);
    expect(result.length).toBeGreaterThan(0);
    expect(
      result.every(
        (p) =>
          p.name.toLowerCase().includes("logitech") ||
          p.brand.toLowerCase().includes("logitech") ||
          p.specsHighlight.join(" ").toLowerCase().includes("logitech")
      )
    ).toBe(true);
  });
});
