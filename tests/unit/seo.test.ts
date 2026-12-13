import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { categories } from "@/data/categories";
import { products } from "@/data/products";
import { filterPublicCatalog } from "@/lib/catalog/commercePolicy";
import {
  FALLBACK_SITE_URL,
  NON_INDEXABLE_PATHS,
  absoluteUrl,
  getSiteOrigin,
  hasConfiguredSiteUrl,
  isIndexablePath,
  BUSINESS_CITY,
  BUSINESS_STREET_DEFAULT,
  formatBusinessPhoneDisplay,
  getBusinessPostalAddress,
} from "@/lib/seo";
import {
  buildBreadcrumbJsonLd,
  buildProductJsonLd,
  buildStoreJsonLd,
} from "@/lib/seo/jsonLd";

describe("getSiteOrigin", () => {
  it("normalizes a configured site URL to its origin", () => {
    expect(
      getSiteOrigin({ NEXT_PUBLIC_SITE_URL: "https://tienda.example/some/path" })
    ).toBe("https://tienda.example");
  });

  it("falls back to localhost instead of guessing a domain", () => {
    expect(getSiteOrigin({})).toBe(FALLBACK_SITE_URL);
    expect(getSiteOrigin({ NEXT_PUBLIC_SITE_URL: "not-a-url" })).toBe(
      FALLBACK_SITE_URL
    );
    expect(hasConfiguredSiteUrl({})).toBe(false);
    expect(
      hasConfiguredSiteUrl({ NEXT_PUBLIC_SITE_URL: "https://tienda.example" })
    ).toBe(true);
  });
});

describe("absoluteUrl", () => {
  it("joins paths against the configured origin", () => {
    const env = { NEXT_PUBLIC_SITE_URL: "https://tienda.example" };
    expect(absoluteUrl("/", env)).toBe("https://tienda.example");
    expect(absoluteUrl("/catalog", env)).toBe("https://tienda.example/catalog");
    expect(absoluteUrl("catalog", env)).toBe("https://tienda.example/catalog");
  });
});

describe("isIndexablePath", () => {
  it("blocks operational and transactional surfaces", () => {
    for (const path of NON_INDEXABLE_PATHS) {
      expect(isIndexablePath(path)).toBe(false);
    }
    expect(isIndexablePath("/dashboard/orders")).toBe(false);
    expect(isIndexablePath("/catalog/portatiles")).toBe(true);
  });
});

describe("local business NAP", () => {
  it("publishes the confirmed Medellín storefront (CC Monterrey Local 247)", () => {
    const address = getBusinessPostalAddress({});
    expect(address.addressLocality).toBe(BUSINESS_CITY);
    expect(address.addressRegion).toBe("Antioquia");
    expect(address.addressCountry).toBe("CO");
    expect(address.streetAddress).toBe(BUSINESS_STREET_DEFAULT);
  });

  it("includes street when configured", () => {
    const address = getBusinessPostalAddress({
      BUSINESS_STREET_ADDRESS: "Calle 10 # 43A-30",
    });
    expect(address.streetAddress).toBe("Calle 10 # 43A-30");
  });

  it("formats Colombian WhatsApp numbers for display", () => {
    expect(formatBusinessPhoneDisplay("573052482799")).toBe("+57 305 248 2799");
  });
});

describe("JSON-LD", () => {
  const env = { NEXT_PUBLIC_SITE_URL: "https://tienda.example" };

  it("emits Organization, ElectronicsStore and WebSite SearchAction", () => {
    const doc = buildStoreJsonLd(env);
    const graph = doc["@graph"] as Record<string, unknown>[];
    const types = graph.flatMap((node) => {
      const t = node["@type"];
      return Array.isArray(t) ? t : [t];
    });
    expect(types).toContain("Organization");
    expect(types).toContain("ElectronicsStore");
    expect(types).toContain("WebSite");
    const website = graph.find((n) => n["@type"] === "WebSite");
    expect(website?.potentialAction).toMatchObject({
      "@type": "SearchAction",
    });
  });

  it("builds Product offers in COP without fake ratings", () => {
    const product = products[0];
    const doc = buildProductJsonLd(product, categories, env);
    expect(doc["@type"]).toBe("Product");
    expect(doc).not.toHaveProperty("aggregateRating");
    const offers = doc.offers as Record<string, unknown>;
    expect(offers.priceCurrency).toBe("COP");
    expect(offers.price).toBe(product.price);
  });

  it("builds BreadcrumbList with absolute items", () => {
    const doc = buildBreadcrumbJsonLd(
      [
        { name: "Inicio", path: "/" },
        { name: "Catálogo", path: "/catalog" },
      ],
      env
    );
    expect(doc["@type"]).toBe("BreadcrumbList");
    const items = doc.itemListElement as { item: string }[];
    expect(items[0].item).toBe("https://tienda.example");
    expect(items[1].item).toBe("https://tienda.example/catalog");
  });
});

describe("sitemap", () => {
  it("covers home, catalog, contacto, every category and every sellable product", async () => {
    const entries = await sitemap();
    const urls = new Set(entries.map((entry) => entry.url));
    expect(urls.has(absoluteUrl("/"))).toBe(true);
    expect(urls.has(absoluteUrl("/catalog"))).toBe(true);
    expect(urls.has(absoluteUrl("/contacto"))).toBe(true);
    for (const category of categories) {
      expect(urls.has(absoluteUrl(`/catalog/${category.slug}`))).toBe(true);
    }
    const sellable = filterPublicCatalog(products);
    for (const product of sellable) {
      expect(urls.has(absoluteUrl(`/product/${product.slug}`))).toBe(true);
    }
    // Productos que no se venden no se indexan (evita fichas huérfanas en Google).
    const sellableSlugs = new Set(sellable.map((p) => p.slug));
    for (const hidden of products.filter((p) => !sellableSlugs.has(p.slug))) {
      expect(urls.has(absoluteUrl(`/product/${hidden.slug}`))).toBe(false);
    }
  });

  it("never lists a non-indexable path and never duplicates a URL", async () => {
    const entries = await sitemap();
    const urls = entries.map((entry) => entry.url);
    expect(new Set(urls).size).toBe(urls.length);
    for (const url of urls) {
      expect(isIndexablePath(new URL(url).pathname)).toBe(true);
    }
  });
});

describe("robots", () => {
  it("advertises the sitemap and disallows private paths", () => {
    const result = robots();
    expect(result.sitemap).toBe(absoluteUrl("/sitemap.xml"));
    const rules = Array.isArray(result.rules) ? result.rules[0] : result.rules;
    expect(rules.allow).toBe("/");
    expect(rules.disallow).toEqual([...NON_INDEXABLE_PATHS]);
  });
});
