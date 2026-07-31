#!/usr/bin/env node
/**
 * Seed idempotente del catálogo hacia Supabase (service role).
 * Uso: node --env-file=.env scripts/db/seed-catalog.mjs
 *
 * Lee el JSON generado por `npm run db:export`
 * (o el export versionado en scripts/db/catalog-seed.json).
 */
import { createClient } from "@supabase/supabase-js";
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";

const root = process.cwd();
const dumpPath = join(root, "scripts/db/catalog-seed.json");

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

async function main() {
  if (!existsSync(dumpPath)) {
    console.error(
      `[seed-catalog] Falta ${dumpPath}. Ejecuta: npm run db:export`
    );
    process.exit(1);
  }

  const dump = JSON.parse(readFileSync(dumpPath, "utf8"));
  const url = required("NEXT_PUBLIC_SUPABASE_URL");
  const key = required("SUPABASE_SERVICE_ROLE_KEY");
  const sb = createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  // Categories
  for (const [index, c] of (dump.categories ?? []).entries()) {
    const { error } = await sb.from("categories").upsert(
      {
        slug: c.slug,
        name: c.name,
        icon: c.icon ?? null,
        description: c.description ?? null,
        insight: c.insight ?? null,
        cover_image: c.coverImage ?? null,
        cover_image_hover: c.coverImageHover ?? null,
        sort_order: index,
      },
      { onConflict: "slug" }
    );
    if (error) throw error;
  }

  const slugToId = new Map();

  for (const p of dump.products) {
    const { data, error } = await sb
      .from("products")
      .upsert(
        {
          slug: p.slug,
          name: p.name,
          brand: p.brand,
          category: p.category,
          usage_profile: p.usageProfile,
          certainty: p.certainty,
          certainty_profile: p.certaintyProfile,
          verdict: p.verdict,
          variant: p.variant,
          status: "active",
          for_who: p.forWho ?? [],
          not_for_who: p.notForWho ?? [],
          specs_highlight: p.specsHighlight ?? [],
          filter_specs: p.filterSpecs ?? {},
        },
        { onConflict: "slug" }
      )
      .select("id, slug")
      .single();
    if (error) throw error;
    slugToId.set(data.slug, data.id);

    // Replace images
    await sb.from("product_images").delete().eq("product_id", data.id);
    const imageRows = [];
    if (p.image) {
      imageRows.push({
        product_id: data.id,
        url: p.image,
        sort_order: 0,
        is_primary: true,
      });
    }
    for (const [i, urlImg] of (p.gallery ?? []).entries()) {
      imageRows.push({
        product_id: data.id,
        url: urlImg,
        sort_order: i + 1,
        is_primary: false,
      });
    }
    if (imageRows.length) {
      const { error: imgErr } = await sb.from("product_images").insert(imageRows);
      if (imgErr) throw imgErr;
    }

    // Close open prices and insert current
    await sb
      .from("product_prices")
      .update({ valid_to: new Date().toISOString() })
      .eq("product_id", data.id)
      .is("valid_to", null);

    const { error: priceErr } = await sb.from("product_prices").insert({
      product_id: data.id,
      amount_cop: p.price,
      valid_from: new Date().toISOString(),
      valid_to: null,
    });
    if (priceErr) throw priceErr;

    const { error: invErr } = await sb.from("inventory_levels").upsert({
      product_id: data.id,
      on_hand: 10,
      reserved: 0,
    });
    if (invErr) throw invErr;
  }

  // Relations after all products exist
  for (const p of dump.products) {
    const fromId = slugToId.get(p.slug);
    if (!fromId) continue;

    await sb.from("product_relations").delete().eq("product_id", fromId);

    const rows = [];
    for (const link of p.compatibleWith ?? []) {
      const toId = slugToId.get(link.slug);
      if (!toId) continue;
      rows.push({
        product_id: fromId,
        target_product_id: toId,
        kind: "compatible",
        reason: link.reason ?? null,
      });
    }
    if (p.combo?.slug) {
      const toId = slugToId.get(p.combo.slug);
      if (toId) {
        rows.push({
          product_id: fromId,
          target_product_id: toId,
          kind: "combo",
          note: p.combo.note ?? null,
        });
      }
    }
    if (rows.length) {
      const { error } = await sb.from("product_relations").insert(rows);
      if (error) throw error;
    }
  }

  console.log(
    `[seed-catalog] Upserted ${dump.products.length} products, ${dump.categories.length} categories.`
  );
  console.log(
    `[seed-catalog] Sample hash ${dump.products[0]?.slug}=${productHash(dump.products[0])}`
  );
}

main().catch((err) => {
  console.error("[seed-catalog]", err.message || err);
  process.exit(1);
});
