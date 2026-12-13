/**
 * Upsert only the products in a slice JSON — never archives or touches other rows.
 * Usage:
 *   node --env-file=.env scripts/db/seed-products-slice.mjs scripts/db/_added-sep55.json
 */
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";

const slicePath = resolve(process.argv[2] ?? "scripts/db/_added-sep55.json");
if (!existsSync(slicePath)) {
  console.error(`[seed-slice] Missing ${slicePath}`);
  process.exit(1);
}
if (!process.env.DATABASE_URL) {
  console.error("[seed-slice] Missing DATABASE_URL");
  process.exit(1);
}

const dump = JSON.parse(readFileSync(slicePath, "utf8"));
const products = dump.products ?? dump;
if (!Array.isArray(products) || products.length === 0) {
  console.error("[seed-slice] No products in slice");
  process.exit(1);
}

const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
await client.connect();

let inserted = 0;
let updated = 0;
let skipped = 0;

try {
  await client.query("BEGIN");
  for (const p of products) {
    const skuKey = String(p.sku ?? "").trim().toUpperCase();
    if (skuKey) {
      const existing = await client.query(
        `SELECT id, slug FROM public.products WHERE upper(trim(sku)) = $1 LIMIT 1`,
        [skuKey]
      );
      if (existing.rows[0] && existing.rows[0].slug !== p.slug) {
        console.log(
          `[seed-slice] skip ${p.sku}: already as ${existing.rows[0].slug}`
        );
        skipped += 1;
        continue;
      }
    }

    const before = await client.query(
      `SELECT id FROM public.products WHERE slug = $1`,
      [p.slug]
    );
    const isUpdate = Boolean(before.rows[0]);

    const { rows } = await client.query(
      `INSERT INTO public.products (
         slug, sku, name, brand, category, condition, usage_profile, certainty,
         certainty_profile, verdict, variant, status, for_who, not_for_who,
         specs_highlight, filter_specs, supplier_orderable, cost_cop
       )
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,'active',$12,$13,$14,$15::jsonb,$16,$17)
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
         cost_cop = COALESCE(EXCLUDED.cost_cop, public.products.cost_cop),
         updated_at = now()
       RETURNING id`,
      [
        p.slug,
        p.sku ?? null,
        p.name,
        p.brand,
        p.category,
        p.condition ?? "new",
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
        p.costCop ?? null,
      ]
    );
    const productId = rows[0].id;

    await client.query(`DELETE FROM public.product_images WHERE product_id = $1`, [
      productId,
    ]);
    if (p.image) {
      await client.query(
        `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
         VALUES ($1, $2, 0, true)`,
        [productId, p.image]
      );
    }

    const currentPrice = await client.query(
      `SELECT amount_cop FROM public.product_prices
       WHERE product_id = $1 AND valid_to IS NULL
       ORDER BY valid_from DESC LIMIT 1`,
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

    if (isUpdate) updated += 1;
    else inserted += 1;
  }
  await client.query("COMMIT");
  console.log(
    `[seed-slice] inserted ${inserted} · updated ${updated} · skipped ${skipped} · total ${products.length}`
  );
} catch (err) {
  await client.query("ROLLBACK");
  console.error("[seed-slice]", err.message || err);
  process.exit(1);
} finally {
  await client.end();
}
