import { describe, expect, it } from "vitest";
import { SeedCatalogRepository } from "@/lib/catalog/SeedCatalogRepository";
import { products } from "@/data/products";
import { categories } from "@/data/categories";

describe("SeedCatalogRepository", () => {
  const repo = new SeedCatalogRepository();

  it("lists the full seed catalog", async () => {
    const list = await repo.listProducts();
    expect(list.length).toBe(products.length);
  });

  it("gets by slug and category", async () => {
    const first = products[0];
    expect((await repo.getBySlug(first.slug))?.slug).toBe(first.slug);
    const byCat = await repo.listByCategory(first.category);
    expect(byCat.every((p) => p.category === first.category)).toBe(true);
  });

  it("lists categories and policies", async () => {
    expect((await repo.listCategories()).length).toBe(categories.length);
    const policies = await repo.getPolicies();
    expect(policies.some((p) => p.key === "shipping")).toBe(true);
  });

  it("returns relations for products with compatibleWith", async () => {
    const withLinks = products.find((p) => (p.compatibleWith?.length ?? 0) > 0)!;
    const rels = await repo.getRelations(withLinks.slug);
    expect(rels.length).toBeGreaterThan(0);
    expect(rels.every((r) => r.fromSlug === withLinks.slug)).toBe(true);
  });
});
