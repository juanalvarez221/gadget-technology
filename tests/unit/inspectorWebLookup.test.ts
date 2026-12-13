import { describe, expect, it } from "vitest";
import type { Product } from "@/data/products";
import { parseBraveWebHits } from "@/lib/search/braveWebHits";
import {
  catalogCoversTopic,
  questionNeedsWebLookup,
} from "@/modules/inspector/fichaCoverage";
import {
  buildModelWebQuery,
  composeWebGroundedReply,
} from "@/modules/inspector/webModelLookup";

function fakeLaptop(overrides: Partial<Product> = {}): Product {
  return {
    slug: "portatil-asus-vivobook-ryzen-9-270-ssd-512gb-ram-16gb",
    name: "Portátil Asus Vivobook Ryzen 9-270 SSD 512GB RAM 16GB",
    brand: "Asus",
    category: "portatiles",
    price: 2_890_000,
    usageProfile: "office",
    certainty: "alto",
    certaintyProfile: "oficina y estudio",
    verdict: "Para estudio y oficina.",
    forWho: ["estudio"],
    notForWho: ["gaming extremo"],
    specsHighlight: ["RAM 16 GB", "SSD 512 GB"],
    filterSpecs: { ramGb: 16, dedicatedGpu: false },
    variant: "standard",
    image: "/products/x.jpg",
    ...overrides,
  };
}

describe("Inspector ficha coverage", () => {
  const product = fakeLaptop();

  it("answers RAM amount from the store ficha without web", () => {
    expect(catalogCoversTopic(product, "cuánta RAM tiene?")).toBe(true);
    expect(questionNeedsWebLookup(product, "cuánta RAM tiene?")).toBe(false);
  });

  it("needs web for military cert when the ficha is silent", () => {
    expect(questionNeedsWebLookup(product, "Cuenta con certificacion militar?")).toBe(
      true
    );
  });

  it("needs web for RAM slots / soldered when the ficha is silent", () => {
    expect(
      questionNeedsWebLookup(
        product,
        "se le podrá mejorar la ram y la memoria más adelante"
      )
    ).toBe(true);
  });

  it("does not look up price on the web", () => {
    expect(questionNeedsWebLookup(product, "cuánto vale?")).toBe(false);
  });
});

describe("Inspector web model lookup", () => {
  const product = fakeLaptop();
  const waUrl = "https://wa.me/573001112233";

  it("builds a query with the model, not a brand dump", () => {
    const q = buildModelWebQuery(product, "Cuenta con certificacion militar?");
    expect(q.toLowerCase()).toMatch(/vivobook/);
    expect(q).toMatch(/MIL-STD/);
    expect(q.toLowerCase()).not.toMatch(/todo el catálogo/);
  });

  it("does not invent RAM slots when snippets are silent", () => {
    const content = composeWebGroundedReply({
      product,
      question: "se le puede mejorar la ram?",
      hits: [
        {
          title: "Vivobook overview",
          snippet: "Consumer notebook for study and office work.",
          url: "https://www.asus.com/laptops/vivobook/",
          host: "asus.com",
        },
      ],
      waUrl,
    });
    expect(content.toLowerCase()).toMatch(/fuentes públicas|no te invento|no cierra/);
    expect(content).not.toMatch(/32 GB|dos ranuras|hasta 32/i);
    expect(content).toMatch(/wa\.me/);
  });

  it("does not treat a MIL-STD mention as store ficha", () => {
    const content = composeWebGroundedReply({
      product,
      question: "Cuenta con certificacion militar?",
      hits: [
        {
          title: "Some listing",
          snippet: "This rugged unit is MIL-STD-810H certified.",
          url: "https://example.com/rugged",
          host: "example.com",
        },
      ],
      waUrl,
    });
    expect(content.toLowerCase()).toMatch(/ficha de tienda/);
    expect(content.toLowerCase()).toMatch(/no lo doy por cerrado|no está en nuestra ficha/);
  });

  it("says military cert is missing when public sources do not mention it", () => {
    const content = composeWebGroundedReply({
      product,
      question: "Cuenta con certificacion militar?",
      hits: [
        {
          title: "Vivobook 15",
          snippet: "Everyday consumer notebook for students.",
          url: "https://www.asus.com/laptops/for-home/vivobook/",
          host: "asus.com",
        },
      ],
      waUrl,
    });
    expect(content.toLowerCase()).toMatch(/militar|rugged|mil-std/);
    expect(content.toLowerCase()).toMatch(/no aparece|uso general|no está/);
    expect(content).not.toMatch(/mil-std-810h/i);
  });

  it("parses Brave hits and drops non-https", () => {
    const hits = parseBraveWebHits({
      web: {
        results: [
          {
            title: "Ok",
            description: "A snippet about Vivobook RAM.",
            url: "https://www.asus.com/x",
          },
          {
            title: "Bad",
            description: "ignore me",
            url: "http://insecure.example/x",
          },
        ],
      },
    });
    expect(hits).toHaveLength(1);
    expect(hits[0]?.host).toBe("asus.com");
  });
});
