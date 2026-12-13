import "server-only";
import { slugify } from "@/modules/admin/catalog/catalogSchemas";
import { dbQueryOne, withTransaction } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { reconcilePendingAgainstEleventaDrop } from "@/modules/inventory/WebPending.server";
import {
  parseEleventaCatalogText,
  type EleventaCatalogRow,
} from "@/modules/inventory/eleventaParse";

export type { EleventaCatalogRow };

export interface EleventaSyncResult {
  ok: true;
  total: number;
  updated: number;
  createdDrafts: number;
  matchedPending: number;
  skipped: number;
}

export interface EleventaCatalogSource {
  loadRows(): Promise<EleventaCatalogRow[]>;
}

export class EleventaCsvSource implements EleventaCatalogSource {
  constructor(private readonly text: string) {}
  async loadRows(): Promise<EleventaCatalogRow[]> {
    return parseEleventaCatalogText(this.text);
  }
}

async function ensureFallbackCategory(): Promise<string> {
  const existing = await dbQueryOne<{ slug: string }>(
    `SELECT slug FROM public.categories ORDER BY sort_order, name LIMIT 1`
  );
  if (existing?.slug) return existing.slug;

  await dbQueryOne(
    `INSERT INTO public.categories (slug, name, description, sort_order)
     VALUES ('general', 'General', 'Categoría provisional desde sync Eleventa', 999)
     ON CONFLICT (slug) DO NOTHING
     RETURNING slug`
  );
  return "general";
}

function draftSlugForSku(sku: string, name: string): string {
  const base = slugify(`${name}-${sku}`) || slugify(sku) || `sku-${sku}`;
  return base.slice(0, 120);
}

/**
 * Upsert by SKU: update eleventa stock (+ optional price); create draft for new SKUs.
 * Reconciles web pending when stock drops.
 */
export async function syncEleventaCatalog(
  source: EleventaCatalogSource
): Promise<EleventaSyncResult> {
  if (!hasDatabaseEnv()) {
    throw new Error("DATABASE_URL no configurada");
  }

  const rows = await source.loadRows();
  let updated = 0;
  let createdDrafts = 0;
  let matchedPending = 0;
  let skipped = 0;

  const fallbackCategory = await ensureFallbackCategory();

  for (const row of rows) {
    const product = await dbQueryOne<{
      id: string;
      status: string;
    }>(
      `SELECT id, status::text AS status FROM public.products WHERE sku = $1 LIMIT 1`,
      [row.sku]
    );

    if (product) {
      const level = await dbQueryOne<{
        eleventa_on_hand: number;
        reserved: number;
      }>(
        `SELECT eleventa_on_hand, reserved FROM public.inventory_levels WHERE product_id = $1`,
        [product.id]
      );
      const previous = level?.eleventa_on_hand ?? 0;
      const reserved = level?.reserved ?? 0;

      await dbQueryOne(
        `INSERT INTO public.inventory_levels
           (product_id, on_hand, eleventa_on_hand, reserved, eleventa_synced_at, updated_at)
         VALUES ($1, $2, $2, $3, now(), now())
         ON CONFLICT (product_id) DO UPDATE SET
           on_hand = GREATEST(EXCLUDED.on_hand, public.inventory_levels.reserved),
           eleventa_on_hand = EXCLUDED.eleventa_on_hand,
           eleventa_synced_at = now(),
           updated_at = now()
         RETURNING product_id`,
        [product.id, row.stock, reserved]
      );

      // Ensure on_hand >= reserved after update
      await dbQueryOne(
        `UPDATE public.inventory_levels
         SET on_hand = GREATEST(on_hand, reserved, eleventa_on_hand),
             updated_at = now()
         WHERE product_id = $1
         RETURNING product_id`,
        [product.id]
      );

      if (row.priceCop != null && row.priceCop >= 0) {
        await withTransaction(async (query) => {
          await query(
            `UPDATE public.product_prices
             SET valid_to = now(), updated_at = now()
             WHERE product_id = $1 AND valid_to IS NULL`,
            [product.id]
          );
          await query(
            `INSERT INTO public.product_prices (product_id, amount_cop)
             VALUES ($1, $2)`,
            [product.id, row.priceCop]
          );
        });
      }

      if (row.costCop != null && row.costCop >= 0) {
        await dbQueryOne(
          `UPDATE public.products
           SET cost_cop = $2, updated_at = now()
           WHERE id = $1
           RETURNING id`,
          [product.id, row.costCop]
        );
      }

      matchedPending += await reconcilePendingAgainstEleventaDrop({
        productId: product.id,
        previousEleventa: previous,
        nextEleventa: row.stock,
      });
      updated += 1;
      continue;
    }

    // New SKU → draft product
    const slug = draftSlugForSku(row.sku, row.name);
    try {
      const created = await withTransaction(async (query) => {
        const inserted = await query<{ id: string }>(
          `INSERT INTO public.products
             (slug, sku, name, brand, category, status, condition,
              usage_profile, certainty, certainty_profile, verdict, variant,
              cost_cop)
           VALUES ($1, $2, $3, $4, $5, 'draft', 'new',
                   'general', 'medio', '', '', 'standard', $6)
           RETURNING id`,
          [
            slug,
            row.sku,
            row.name,
            "Por definir",
            fallbackCategory,
            row.costCop,
          ]
        );
        const id = inserted[0]?.id;
        if (!id) throw new Error("insert_failed");

        await query(
          `INSERT INTO public.product_prices (product_id, amount_cop)
           VALUES ($1, $2)`,
          [id, row.priceCop ?? 0]
        );
        await query(
          `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
           VALUES ($1, $2, 0, true)`,
          [id, "/products/placeholder.jpg"]
        );
        await query(
          `INSERT INTO public.inventory_levels
             (product_id, on_hand, eleventa_on_hand, reserved, eleventa_synced_at)
           VALUES ($1, $2, $2, 0, now())`,
          [id, row.stock]
        );
        return id;
      });
      if (created) createdDrafts += 1;
    } catch {
      skipped += 1;
    }
  }

  return {
    ok: true,
    total: rows.length,
    updated,
    createdDrafts,
    matchedPending,
    skipped,
  };
}

export async function syncEleventaFromCsvText(
  text: string
): Promise<EleventaSyncResult> {
  return syncEleventaCatalog(new EleventaCsvSource(text));
}
