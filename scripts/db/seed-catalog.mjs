#!/usr/bin/env node
/**
 * Seed idempotente del catálogo hacia Postgres.
 * Uso:
 *   node --env-file=.env scripts/db/seed-catalog.mjs
 *   node --env-file=.env scripts/db/seed-catalog.mjs --categories-only
 *
 * Lee el JSON generado por `npm run db:export`
 * (o el export versionado en scripts/db/catalog-seed.json).
 */
import { createHash } from "node:crypto";
import { readFileSync, existsSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

const root = process.cwd();
const dumpPath = join(root, "scripts/db/catalog-seed.json");
const categoriesOnly = process.argv.includes("--categories-only");

function requiredUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error(
      "[seed-catalog] Missing DATABASE_URL. Run `npm run db:start` then `npm run db:env`."
    );
    process.exit(1);
  }
  return url;
}

function productHash(p) {
  const normalized = {
    slug: p.slug,
    sku: p.sku ?? null,
    name: p.name,
    brand: p.brand,
    category: p.category,
    condition: p.condition ?? "new",
    price: p.price,
    onHand: p.onHand ?? 0,
    supplierOrderable: p.supplierOrderable !== false,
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
  const categories = dump.categories ?? [];
  if (categories.length === 0) {
    console.error("[seed-catalog] El dump no tiene categories.");
    process.exit(1);
  }

  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();

  try {
    // Categories (always — storefront mosaic/nav depend on these)
    for (const [index, c] of categories.entries()) {
      await client.query(
        `INSERT INTO public.categories (slug, name, icon, description, insight, cover_image, cover_image_hover, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         ON CONFLICT (slug) DO UPDATE SET
           name = EXCLUDED.name,
           icon = EXCLUDED.icon,
           description = EXCLUDED.description,
           insight = EXCLUDED.insight,
           cover_image = EXCLUDED.cover_image,
           cover_image_hover = EXCLUDED.cover_image_hover,
           sort_order = EXCLUDED.sort_order,
           updated_at = now()`,
        [
          c.slug,
          c.name,
          c.icon ?? null,
          c.description ?? null,
          c.insight ?? null,
          c.coverImage ?? null,
          c.coverImageHover ?? null,
          index,
        ]
      );
    }

    if (categoriesOnly) {
      console.log(
        `[seed-catalog] Upserted ${categories.length} categories (products skipped).`
      );
      return;
    }

    const slugToId = new Map();
    const keepSlugs = dump.products.map((p) => p.slug).filter(Boolean);
    const keepSkus = dump.products.map((p) => p.sku).filter(Boolean);

    if (keepSkus.length > 0) {
      await client.query(
        `UPDATE public.products
         SET sku = NULL, updated_at = now()
         WHERE sku = ANY($1::text[])
           AND NOT (slug = ANY($2::text[]))`,
        [keepSkus, keepSlugs]
      );
    }

    for (const p of dump.products) {
      const condition = p.condition ?? "new";

      const { rows } = await client.query(
        `INSERT INTO public.products (
           slug, sku, name, brand, category, condition, usage_profile, certainty,
           certainty_profile, verdict, variant, status, for_who, not_for_who,
           specs_highlight, filter_specs, supplier_orderable
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, 'active', $12, $13, $14, $15::jsonb, $16)
         ON CONFLICT (slug) DO UPDATE SET
           sku = COALESCE(EXCLUDED.sku, public.products.sku),
           name = EXCLUDED.name,
           brand = EXCLUDED.brand,
           category = EXCLUDED.category,
           condition = EXCLUDED.condition,
           usage_profile = EXCLUDED.usage_profile,
           certainty = EXCLUDED.certainty,
           certainty_profile = EXCLUDED.certainty_profile,
           verdict = EXCLUDED.verdict,
           variant = EXCLUDED.variant,
           status = 'active',
           for_who = EXCLUDED.for_who,
           not_for_who = EXCLUDED.not_for_who,
           specs_highlight = EXCLUDED.specs_highlight,
           filter_specs = EXCLUDED.filter_specs,
           supplier_orderable = EXCLUDED.supplier_orderable,
           updated_at = now()
         RETURNING id, slug`,
        [
          p.slug,
          p.sku ?? null,
          p.name,
          p.brand,
          p.category,
          condition,
          p.usageProfile,
          p.certainty,
          p.certaintyProfile,
          p.verdict,
          p.variant,
          p.forWho ?? [],
          p.notForWho ?? [],
          p.specsHighlight ?? [],
          JSON.stringify(p.filterSpecs ?? {}),
          p.supplierOrderable !== false,
        ]
      );
      const productId = rows[0].id;
      slugToId.set(p.slug, productId);

      // Replace images
      await client.query(`DELETE FROM public.product_images WHERE product_id = $1`, [
        productId,
      ]);
      const imageRows = [];
      if (p.image) {
        imageRows.push({ url: p.image, sortOrder: 0, isPrimary: true });
      }
      for (const [i, urlImg] of (p.gallery ?? []).entries()) {
        imageRows.push({ url: urlImg, sortOrder: i + 1, isPrimary: false });
      }
      for (const img of imageRows) {
        await client.query(
          `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
           VALUES ($1, $2, $3, $4)`,
          [productId, img.url, img.sortOrder, img.isPrimary]
        );
      }

      const currentPrice = await client.query(
        `SELECT amount_cop
         FROM public.product_prices
         WHERE product_id = $1 AND valid_to IS NULL
         ORDER BY valid_from DESC
         LIMIT 1`,
        [productId]
      );
      const nextPrice = Math.round(Number(p.price));
      if (Number(currentPrice.rows[0]?.amount_cop) !== nextPrice) {
        await client.query(
          `UPDATE public.product_prices
           SET valid_to = clock_timestamp(), updated_at = now()
           WHERE product_id = $1 AND valid_to IS NULL`,
          [productId]
        );
        await client.query(
          `INSERT INTO public.product_prices (product_id, amount_cop, valid_from, valid_to)
           VALUES ($1, $2, clock_timestamp() + interval '1 millisecond', NULL)`,
          [productId, nextPrice]
        );
      }

      const onHand = Math.max(0, Math.floor(Number(p.onHand ?? 0)));
      await client.query(
        `INSERT INTO public.inventory_levels (product_id, on_hand, eleventa_on_hand, reserved, eleventa_synced_at)
         VALUES ($1, $2, $2, 0, now())
         ON CONFLICT (product_id) DO UPDATE SET
           on_hand = GREATEST(EXCLUDED.on_hand, public.inventory_levels.reserved),
           eleventa_on_hand = EXCLUDED.eleventa_on_hand,
           eleventa_synced_at = now(),
           updated_at = now()`,
        [productId, onHand]
      );
    }

    // Relations after all products exist
    for (const p of dump.products) {
      const fromId = slugToId.get(p.slug);
      if (!fromId) continue;

      await client.query(`DELETE FROM public.product_relations WHERE product_id = $1`, [
        fromId,
      ]);

      const rows = [];
      for (const link of p.compatibleWith ?? []) {
        const toId = slugToId.get(link.slug);
        if (!toId) continue;
        rows.push({
          targetId: toId,
          kind: "compatible",
          reason: link.reason ?? null,
          note: null,
        });
      }
      if (p.combo?.slug) {
        const toId = slugToId.get(p.combo.slug);
        if (toId) {
          rows.push({ targetId: toId, kind: "combo", reason: null, note: p.combo.note ?? null });
        }
      }
      for (const rel of rows) {
        await client.query(
          `INSERT INTO public.product_relations (product_id, target_product_id, kind, reason, note)
           VALUES ($1, $2, $3, $4, $5)`,
          [fromId, rel.targetId, rel.kind, rel.reason, rel.note]
        );
      }
    }

    if (keepSlugs.length > 0) {
      const archived = await client.query(
        `UPDATE public.products
         SET status = 'archived', updated_at = now()
         WHERE status IN ('active', 'draft')
           AND NOT (slug = ANY($1::text[]))
         RETURNING slug`,
        [keepSlugs]
      );
      if (archived.rowCount > 0) {
        console.log(
          `[seed-catalog] Archived ${archived.rowCount} products not in this dump.`
        );
      }
    }

    console.log(
      `[seed-catalog] Upserted ${dump.products.length} products, ${categories.length} categories.`
    );
    console.log(
      `[seed-catalog] Sample hash ${dump.products[0]?.slug}=${productHash(dump.products[0])}`
    );
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[seed-catalog]", err.message || err);
  process.exit(1);
});
