import { describe, expect, it } from "vitest";
import { SeedCatalogRepository } from "@/lib/catalog/SeedCatalogRepository";
import { belongsInStorefrontCategory } from "@/lib/catalog/productKind";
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
    expect(byCat.every((p) => belongsInStorefrontCategory(p, first.category))).toBe(true);
  });

  it("lists categories and policies", async () => {
    expect((await repo.listCategories()).length).toBe(categories.length);
    const policies = await repo.getPolicies();
    expect(policies.some((p) => p.key === "shipping")).toBe(true);
  });

  it("returns relations as an array (curated links are optional)", async () => {
    const rels = await repo.getRelations(products[0]!.slug);
    expect(Array.isArray(rels)).toBe(true);
  });
});
