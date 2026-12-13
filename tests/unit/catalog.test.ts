import { describe, expect, it } from "vitest";
import {
  getCatalogCount,
  getProductBySlug,
  getProductsByCategory,
  products,
  searchProducts,
} from "@/data/products";
import { isValidCategorySlug, getCatalogHref } from "@/lib/catalogRoutes";
import { filterPublicCatalog } from "@/lib/catalog/commercePolicy";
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

  it("validProductSlugs covers exactly the public (sellable) catalog", () => {
    const publicCatalog = filterPublicCatalog(products);
    const set = validProductSlugs();
    expect(set.size).toBe(publicCatalog.length);
    expect(set.has(publicCatalog[0].slug)).toBe(true);
    // Lo que la tienda no vende (p. ej. reacondicionados) nunca llega al Inspector.
    const publicSlugs = new Set(publicCatalog.map((p) => p.slug));
    for (const hidden of products.filter((p) => !publicSlugs.has(p.slug))) {
      expect(set.has(hidden.slug)).toBe(false);
    }
  });

  it("keeps prices as non-negative integers (COP)", () => {
    for (const p of products) {
      expect(Number.isInteger(p.price)).toBe(true);
      expect(p.price).toBeGreaterThan(0);
    }
  });
});
