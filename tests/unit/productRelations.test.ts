import { describe, expect, it } from "vitest";
import { products } from "@/data/products";
import {
  getProductRecommendations,
  getRelatedProducts,
} from "@/lib/productRelations";

describe("productRelations", () => {
  it("returns related products for a seed slug", () => {
    const related = getRelatedProducts(products[0]!.slug, 3);
    expect(related.length).toBeGreaterThan(0);
    expect(related.every((p) => p.slug !== products[0]!.slug)).toBe(true);
  });

  it("builds recommendations object with similar/pairsWith arrays", () => {
    const product = products[0];
    const recs = getProductRecommendations(product.slug);
    expect(recs).toBeTruthy();
    expect(Array.isArray(recs.similar)).toBe(true);
    expect(Array.isArray(recs.pairsWith)).toBe(true);
  });

  it("prefers office-aligned complements when usageHint is office", () => {
    const webcam = products.find((p) => p.slug.includes("c920") || p.category === "webcams");
    expect(webcam).toBeTruthy();
    const recs = getProductRecommendations(webcam!.slug, {
      usageHint: "office",
      pairsWith: 2,
      similar: 0,
    });
    expect(recs.pairsWith.length).toBeGreaterThan(0);
    expect(
      recs.pairsWith.every(
        (p) =>
          p.product.usageProfile !== "gaming" ||
          (p.product.category !== "mouses" && p.product.category !== "audio")
      )
    ).toBe(true);
  });
});
