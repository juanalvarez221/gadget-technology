import { describe, expect, it } from "vitest";
import { toStorefrontCatalogProduct } from "@/lib/catalog/storefrontCatalog";
import { selectFeaturedProducts } from "@/lib/catalog/selectors";
import type { Product } from "@/data/products";

function stub(overrides: Partial<Product> = {}): Product {
  return {
    slug: "demo-sku",
    name: "Demo",
    brand: "Gadget",
    category: "portatiles",
    condition: "new",
    price: 1_000_000,
    usageProfile: "office",
    certainty: "alto",
    certaintyProfile: "Perfil largo.\nSegunda línea que no debe ir al cliente.",
    verdict: "Primera línea del veredicto.\nEl resto es copy de ficha.",
    forWho: ["oficina", "estudio"],
    notForWho: ["gaming extremo"],
    specsHighlight: ["i5", "16 GB", "512 GB", "FHD", "extra"],
    filterSpecs: {},
    variant: "recommended",
    image: "/products/uploads/demo.jpg?v=99",
    gallery: ["/products/uploads/demo-2.jpg"],
    ...overrides,
  };
}

describe("toStorefrontCatalogProduct", () => {
  it("drops gallery and long copy while keeping filter/card fields", () => {
    const slim = toStorefrontCatalogProduct(stub());
    expect(slim.gallery).toBeUndefined();
    expect(slim.forWho).toEqual([]);
    expect(slim.notForWho).toEqual([]);
    expect(slim.verdict).toBe("Primera línea del veredicto.");
    expect(slim.specsHighlight).toEqual(["i5", "16 GB", "512 GB", "FHD"]);
    expect(slim.image).toBe("/products/uploads/demo.jpg");
    expect(slim.price).toBe(1_000_000);
  });
});

describe("selectFeaturedProducts", () => {
  it("caps the home carousel so it does not mount hundreds of cards", () => {
    const many = Array.from({ length: 40 }, (_, i) =>
      stub({ slug: `sku-${i}`, variant: "recommended" })
    );
    expect(selectFeaturedProducts(many)).toHaveLength(12);
    expect(selectFeaturedProducts(many, 3)).toHaveLength(3);
  });
});
