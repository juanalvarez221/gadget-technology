import { describe, expect, it } from "vitest";
import { categories } from "@/data/categories";
import {
  MOSAIC_FEATURED,
  PUZZLE_MOSAIC,
  PUZZLE_MOSAIC_MOBILE,
  PUZZLE_MOSAIC_TABLET,
} from "@/lib/categoryPuzzleLayout";

describe("category mosaic", () => {
  it("places every storefront category on mobile, tablet and desktop", () => {
    expect(categories.length).toBe(12);
    for (const cat of categories) {
      expect(PUZZLE_MOSAIC[cat.slug], cat.slug).toBeDefined();
      expect(PUZZLE_MOSAIC_MOBILE[cat.slug], cat.slug).toBeDefined();
      expect(PUZZLE_MOSAIC_TABLET[cat.slug], cat.slug).toBeDefined();
    }
  });

  it("features the volume heroes", () => {
    expect([...MOSAIC_FEATURED]).toEqual(["portatiles", "componentes"]);
  });
});
