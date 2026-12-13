import { describe, expect, it } from "vitest";
import { getCategoryHoverCover, getCategoryRestCover } from "@/lib/categoryCovers";

describe("category cover tones", () => {
  it("uses black at rest and orange studio on hover", () => {
    const cat = {
      coverImage: "/categories/portatiles-black.png",
      coverImageHover: "/categories/portatiles-yellow.png",
    };
    expect(getCategoryRestCover(cat)).toBe("/categories/portatiles-black.png");
    expect(getCategoryHoverCover(cat)).toBe("/categories/portatiles-yellow.png");
  });

  it("derives the black rest file if the DB only has the studio path", () => {
    expect(
      getCategoryRestCover({
        coverImage: "/categories/audio-yellow.png",
        coverImageHover: "/categories/audio-yellow.png",
      })
    ).toBe("/categories/audio-black.png");
  });
});
