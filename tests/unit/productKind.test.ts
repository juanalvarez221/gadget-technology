import { describe, expect, it } from "vitest";
import {
  belongsInStorefrontCategory,
  isCompleteLaptop,
  storefrontCategoryForProduct,
} from "@/lib/catalog/productKind";

describe("productKind", () => {
  it("keeps a real laptop in portátiles", () => {
    const laptop = {
      name: "Portátil x Dell Latitude 7480 Core I5 7300U 8GB RAM SSD 256GB 14",
      brand: "Dell",
      category: "portatiles",
    };
    expect(isCompleteLaptop(laptop)).toBe(true);
    expect(storefrontCategoryForProduct(laptop)).toBe("portatiles");
    expect(belongsInStorefrontCategory(laptop, "portatiles")).toBe(true);
  });

  it("moves a ThinkPad battery out of portátiles", () => {
    const battery = {
      name: "Batería de Portátil Lenovo ThinkPad",
      brand: "Lenovo",
      category: "portatiles",
    };
    expect(isCompleteLaptop(battery)).toBe(false);
    expect(storefrontCategoryForProduct(battery)).toBe("accesorios");
    expect(belongsInStorefrontCategory(battery, "portatiles")).toBe(false);
    expect(belongsInStorefrontCategory(battery, "accesorios")).toBe(true);
  });
});
