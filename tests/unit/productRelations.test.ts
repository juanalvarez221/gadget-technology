import { describe, expect, it } from "vitest";
import { products } from "@/data/products";
import {
  getProductRecommendations,
  getRelatedProducts,
} from "@/lib/productRelations";

describe("productRelations", () => {
  it("returns related products for a seed slug with curated links", () => {
    const withLinks = products.find((p) => (p.compatibleWith?.length ?? 0) > 0);
    expect(withLinks).toBeTruthy();
    const related = getRelatedProducts(withLinks!.slug, 3);
    expect(related.length).toBeGreaterThan(0);
    expect(related.every((p) => p.slug !== withLinks!.slug)).toBe(true);
  });

  it("builds recommendations object with similar/pairsWith arrays", () => {
    const product = products[0];
    const recs = getProductRecommendations(product.slug);
    expect(recs).toBeTruthy();
    expect(Array.isArray(recs.similar)).toBe(true);
    expect(Array.isArray(recs.pairsWith)).toBe(true);
  });
});
