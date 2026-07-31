import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { products } from "../../src/data/products.ts";
import { categories } from "../../src/data/categories.ts";

const out = join(process.cwd(), "scripts/db/catalog-seed.json");

const payload = {
  exportedAt: new Date().toISOString(),
  productCount: products.length,
  categories: categories.map((c) => ({
    slug: c.slug,
    name: c.name,
    icon: c.icon,
    description: c.description,
    insight: c.insight,
    coverImage: c.coverImage,
    coverImageHover: c.coverImageHover,
  })),
  products: products.map((p) => ({
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    condition: p.condition,
    price: p.price,
    usageProfile: p.usageProfile,
    certainty: p.certainty,
    certaintyProfile: p.certaintyProfile,
    verdict: p.verdict,
    variant: p.variant,
    forWho: p.forWho,
    notForWho: p.notForWho,
    specsHighlight: p.specsHighlight,
    filterSpecs: p.filterSpecs,
    image: p.image,
    gallery: p.gallery ?? [],
    compatibleWith: p.compatibleWith ?? [],
    combo: p.combo ?? null,
  })),
};

writeFileSync(out, JSON.stringify(payload, null, 2), "utf8");
console.log(`[export-seed-catalog] ${payload.productCount} products → ${out}`);
