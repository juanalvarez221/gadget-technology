import { describe, expect, it } from "vitest";
import {
  getCatalogCount,
  getProductBySlug,
  getProductsByCategory,
  products,
  searchProducts,
} from "@/data/products";
import { isValidCategorySlug, getCatalogHref } from "@/lib/catalogRoutes";
import { validProductSlugs } from "@/lib/inspectorCatalogContext";

describe("catalog seed characterization", () => {
  it("exposes a non-empty product list with unique slugs", () => {
    expect(getCatalogCount()).toBeGreaterThan(50);
    const slugs = products.map((p) => p.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
  });

  it("resolves known slug and category helpers", () => {
    const first = products[0];
    expect(getProductBySlug(first.slug)?.slug).toBe(first.slug);
    expect(getProductsByCategory(first.category).length).toBeGreaterThan(0);
    expect(isValidCategorySlug(first.category)).toBe(true);
    expect(getCatalogHref(first.category)).toContain(first.category);
  });

  it("searchProducts matches brand or name case-insensitively", () => {
    const hit = searchProducts(products[0].brand.slice(0, 3));
    expect(hit.length).toBeGreaterThan(0);
  });

  it("validProductSlugs covers the full seed", () => {
    const set = validProductSlugs();
    expect(set.size).toBe(products.length);
    expect(set.has(products[0].slug)).toBe(true);
  });

  it("keeps prices as non-negative integers (COP)", () => {
    for (const p of products) {
      expect(Number.isInteger(p.price)).toBe(true);
      expect(p.price).toBeGreaterThan(0);
    }
  });
});
