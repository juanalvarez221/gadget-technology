#!/usr/bin/env node
/**
 * Verifies seed JSON vs Postgres catalog parity (count, slugs, relations, prices, hashes).
 */
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const dumpPath = join(process.cwd(), "scripts/db/catalog-seed.json");

function requiredUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error(
      "[db:verify] Missing DATABASE_URL. Run `npm run db:start` then `npm run db:env`."
    );
    process.exit(1);
  }
  return url;
}

function productHash(p) {
  const normalized = {
    slug: p.slug,
    name: p.name,
    brand: p.brand,
    category: p.category,
    price: p.price,
    usageProfile: p.usageProfile,
    certainty: p.certainty,
    certaintyProfile: p.certaintyProfile,
    verdict: p.verdict,
    variant: p.variant,
    forWho: p.forWho ?? [],
    notForWho: p.notForWho ?? [],
    specsHighlight: p.specsHighlight ?? [],
    filterSpecs: p.filterSpecs ?? {},
    image: p.image,
    gallery: p.gallery ?? [],
    compatibleWith: p.compatibleWith ?? [],
    combo: p.combo ?? null,
  };
  return createHash("sha256").update(JSON.stringify(normalized)).digest("hex");
}

function fail(msg) {
  console.error(`[db:verify] FAIL: ${msg}`);
  process.exitCode = 1;
}

async function main() {
  if (!existsSync(dumpPath)) {
    fail(`Missing ${dumpPath}. Run export first.`);
    return;
  }
  const dump = JSON.parse(readFileSync(dumpPath, "utf8"));
  const expected = dump.productCount ?? dump.products.length;

  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();

  let products;
  try {
    const { rows } = await client.query(
      `SELECT
         p.id, p.slug, p.name, p.brand, p.category, p.usage_profile, p.certainty,
         p.certainty_profile, p.verdict, p.variant, p.for_who, p.not_for_who,
         p.specs_highlight, p.filter_specs,
         COALESCE(
           (SELECT json_agg(json_build_object('amount_cop', pr.amount_cop, 'valid_to', pr.valid_to))
            FROM public.product_prices pr WHERE pr.product_id = p.id),
           '[]'
         ) AS product_prices,
         COALESCE(
           (SELECT json_agg(json_build_object('url', pi.url, 'is_primary', pi.is_primary, 'sort_order', pi.sort_order))
            FROM public.product_images pi WHERE pi.product_id = p.id),
           '[]'
         ) AS product_images,
         COALESCE(
           (SELECT json_agg(json_build_object('kind', rel.kind, 'reason', rel.reason, 'note', rel.note, 'target_slug', tp.slug))
            FROM public.product_relations rel
            JOIN public.products tp ON tp.id = rel.target_product_id
            WHERE rel.product_id = p.id),
           '[]'
         ) AS product_relations
       FROM public.products p
       WHERE p.status = 'active'`
    );
    products = rows;
  } finally {
    await client.end();
  }

  if (products.length !== expected) {
    fail(`Count mismatch: seed=${expected} db=${products.length}`);
  } else {
    console.log(`[db:verify] count OK (${expected})`);
  }

  const bySlug = new Map(products.map((p) => [p.slug, p]));
  const seedSlugs = new Set(dump.products.map((p) => p.slug));

  for (const slug of seedSlugs) {
    if (!bySlug.has(slug)) fail(`Missing slug in DB: ${slug}`);
  }
  for (const slug of bySlug.keys()) {
    if (!seedSlugs.has(slug)) fail(`Extra slug in DB: ${slug}`);
  }

  const categories = new Set([
    "portatiles",
    "reacondicionados",
    "tablets",
    "monitores",
    "componentes",
    "webcams",
    "audio",
    "mouses",
    "impresion",
  ]);

  let hashMismatches = 0;
  for (const seed of dump.products) {
    const row = bySlug.get(seed.slug);
    if (!row) continue;
    if (!categories.has(row.category)) fail(`Invalid category ${row.category} on ${row.slug}`);

    const priceRow = (row.product_prices ?? []).find((pr) => pr.valid_to == null);
    const price = priceRow?.amount_cop;
    if (!Number.isInteger(price) || price <= 0) {
      fail(`Invalid price on ${row.slug}: ${price}`);
    }

    const images = [...(row.product_images ?? [])].sort(
      (a, b) => a.sort_order - b.sort_order
    );
    const primary = images.find((i) => i.is_primary) ?? images[0];
    const gallery = images.filter((i) => i.url !== primary?.url).map((i) => i.url);

    const reconstructed = {
      slug: row.slug,
      name: row.name,
      brand: row.brand,
      category: row.category,
      price,
      usageProfile: row.usage_profile,
      certainty: row.certainty,
      certaintyProfile: row.certainty_profile,
      verdict: row.verdict,
      variant: row.variant,
      forWho: row.for_who ?? [],
      notForWho: row.not_for_who ?? [],
      specsHighlight: row.specs_highlight ?? [],
      filterSpecs: row.filter_specs ?? {},
      image: primary?.url ?? "",
      gallery,
      compatibleWith: (row.product_relations ?? [])
        .filter((r) => r.kind === "compatible")
        .map((r) => ({
          slug: r.target_slug,
          reason: r.reason ?? "",
        }))
        .filter((r) => r.slug),
      combo:
        (row.product_relations ?? [])
          .filter((r) => r.kind === "combo")
          .map((r) => ({
            slug: r.target_slug,
            note: r.note ?? "",
          }))[0] ?? null,
    };

    // Relation target existence
    for (const rel of reconstructed.compatibleWith) {
      if (!bySlug.has(rel.slug)) fail(`Dangling relation ${seed.slug} → ${rel.slug}`);
    }

    const seedH = productHash(seed);
    const dbH = productHash(reconstructed);
    if (seedH !== dbH) {
      hashMismatches += 1;
      console.warn(`[db:verify] hash mismatch for ${seed.slug}`);
    }
  }

  if (hashMismatches > 0) {
    fail(`${hashMismatches} product hash mismatches`);
  } else if (!process.exitCode) {
    console.log("[db:verify] PASS — parity OK");
  }
}

main().catch((err) => {
  console.error("[db:verify]", err.message || err);
  process.exit(1);
});
