import { describe, expect, it } from "vitest";
import { categories as seedCategories } from "@/data/categories";
import { resolveStorefrontCategories } from "@/lib/catalog/storefrontCategories";

describe("resolveStorefrontCategories", () => {
  it("falls back to seed when DB is empty", () => {
    const resolved = resolveStorefrontCategories([]);
    expect(resolved).toEqual(seedCategories);
    expect(resolved.length).toBeGreaterThan(0);
  });

  it("keeps DB rows when present", () => {
    const db = [
      {
        id: "portatiles",
        slug: "portatiles",
        name: "Portátiles",
        icon: "Laptop",
        description: "from-db",
        insight: "x",
      },
    ];
    expect(resolveStorefrontCategories(db)).toEqual(db);
  });
});
