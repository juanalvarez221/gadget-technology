import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { getDb } from "@/lib/db/client.server";
import { computeSellable } from "@/modules/inventory/sellableMath";

export { computeSellable };

export interface SellableSnapshot {
  productId: string;
  eleventaOnHand: number;
  pendingOpen: number;
  reserved: number;
  sellable: number;
}

export async function getSellableForProduct(
  productId: string
): Promise<SellableSnapshot | null> {
  if (!hasDatabaseEnv()) return null;
  const row = await dbQueryOne<{
    product_id: string;
    eleventa_on_hand: number;
    reserved: number;
    pending_open: string | number;
  }>(
    `SELECT il.product_id, il.eleventa_on_hand, il.reserved,
            public.inventory_open_pending_qty(il.product_id) AS pending_open
     FROM public.inventory_levels il
     WHERE il.product_id = $1`,
    [productId]
  );
  if (!row) return null;
  const pendingOpen = Number(row.pending_open ?? 0);
  return {
    productId: row.product_id,
    eleventaOnHand: row.eleventa_on_hand,
    pendingOpen,
    reserved: row.reserved,
    sellable: computeSellable({
      eleventaOnHand: row.eleventa_on_hand,
      pendingOpen,
      reserved: row.reserved,
    }),
  };
}

export async function getSellableByProductIds(
  productIds: readonly string[]
): Promise<Map<string, SellableSnapshot>> {
  const map = new Map<string, SellableSnapshot>();
  if (!hasDatabaseEnv() || productIds.length === 0) return map;

  const rows = await dbQuery<{
    product_id: string;
    eleventa_on_hand: number;
    reserved: number;
    pending_open: string | number;
  }>(
    `SELECT il.product_id, il.eleventa_on_hand, il.reserved,
            public.inventory_open_pending_qty(il.product_id) AS pending_open
     FROM public.inventory_levels il
     WHERE il.product_id = ANY($1::uuid[])`,
    [productIds]
  );

  for (const row of rows) {
    const pendingOpen = Number(row.pending_open ?? 0);
    map.set(row.product_id, {
      productId: row.product_id,
      eleventaOnHand: row.eleventa_on_hand,
      pendingOpen,
      reserved: row.reserved,
      sellable: computeSellable({
        eleventaOnHand: row.eleventa_on_hand,
        pendingOpen,
        reserved: row.reserved,
      }),
    });
  }
  return map;
}

/** Sync on_hand mirror to eleventa_on_hand (local edits / seed). */
export async function mirrorOnHandToEleventa(
  productId: string,
  onHand: number
): Promise<void> {
  if (!hasDatabaseEnv()) return;
  await getDb()
    .from("inventory_levels")
    .update({
      eleventa_on_hand: onHand,
      eleventa_synced_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .eq("product_id", productId);
}
