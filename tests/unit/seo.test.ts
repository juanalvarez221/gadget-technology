import { describe, expect, it } from "vitest";
import robots from "@/app/robots";
import sitemap from "@/app/sitemap";
import { categories } from "@/data/categories";
import { products } from "@/data/products";
import {
  FALLBACK_SITE_URL,
  NON_INDEXABLE_PATHS,
  absoluteUrl,
  getSiteOrigin,
  hasConfiguredSiteUrl,
  isIndexablePath,
} from "@/lib/seo";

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

describe("sitemap", () => {
  it("covers home, catalog, every category and every product", async () => {
    const entries = await sitemap();
    const urls = new Set(entries.map((entry) => entry.url));
    expect(urls.has(absoluteUrl("/"))).toBe(true);
    expect(urls.has(absoluteUrl("/catalog"))).toBe(true);
    for (const category of categories) {
      expect(urls.has(absoluteUrl(`/catalog/${category.slug}`))).toBe(true);
    }
    for (const product of products) {
      expect(urls.has(absoluteUrl(`/product/${product.slug}`))).toBe(true);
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
