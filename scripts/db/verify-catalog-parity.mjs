#!/usr/bin/env node
/**
 * Verifies seed JSON vs Supabase catalog parity (count, slugs, relations, prices, hashes).
 */
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const dumpPath = join(process.cwd(), "scripts/db/catalog-seed.json");

function required(name) {
  const v = process.env[name]?.trim();
  if (!v) throw new Error(`Missing env ${name}`);
  return v;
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

  const sb = createClient(
    required("NEXT_PUBLIC_SUPABASE_URL"),
    required("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const { data: products, error } = await sb
    .from("products")
    .select(
      "id, slug, name, brand, category, usage_profile, certainty, certainty_profile, verdict, variant, for_who, not_for_who, specs_highlight, filter_specs, product_prices(amount_cop, valid_to), product_images(url, is_primary, sort_order), product_relations(kind, reason, note, target:target_product_id(slug))"
    )
    .eq("status", "active");
  if (error) throw error;

  if ((products?.length ?? 0) !== expected) {
    fail(`Count mismatch: seed=${expected} db=${products?.length ?? 0}`);
  } else {
    console.log(`[db:verify] count OK (${expected})`);
  }

  const bySlug = new Map((products ?? []).map((p) => [p.slug, p]));
  const seedSlugs = new Set(dump.products.map((p) => p.slug));

  for (const slug of seedSlugs) {
    if (!bySlug.has(slug)) fail(`Missing slug in DB: ${slug}`);
  }
  for (const slug of bySlug.keys()) {
    if (!seedSlugs.has(slug)) fail(`Extra slug in DB: ${slug}`);
  }

  const categories = new Set([
    "portatiles",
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
          slug: r.target?.slug,
          reason: r.reason ?? "",
        }))
        .filter((r) => r.slug),
      combo:
        (row.product_relations ?? [])
          .filter((r) => r.kind === "combo")
          .map((r) => ({
            slug: r.target?.slug,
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
