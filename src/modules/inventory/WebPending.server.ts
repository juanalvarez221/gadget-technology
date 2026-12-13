import "server-only";
import { dbQuery, dbQueryOne, withTransaction } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { getDb } from "@/lib/db/client.server";
import { recordAuditLog } from "@/lib/auth/authorize.server";

export type WebPendingStatus = "open" | "matched" | "cancelled";

export interface WebPendingRow {
  id: string;
  orderId: string;
  orderItemId: string | null;
  productId: string;
  quantity: number;
  status: WebPendingStatus;
  createdAt: string;
  matchedAt: string | null;
  orderReference: string | null;
  productSlug: string | null;
  productName: string | null;
  productSku: string | null;
}

/**
 * After a web sale commits in eleventa mode: open pending lines per order item.
 * Idempotent per order (skips if open/matched rows already exist).
 */
export async function openWebPendingForOrder(
  orderId: string
): Promise<number> {
  if (!hasDatabaseEnv()) return 0;

  const existing = await dbQueryOne<{ n: string | number }>(
    `SELECT count(*)::int AS n FROM public.inventory_web_pending WHERE order_id = $1`,
    [orderId]
  );
  if (Number(existing?.n ?? 0) > 0) return 0;

  const items = await dbQuery<{
    id: string;
    product_id: string | null;
    quantity: number;
  }>(
    `SELECT id, product_id, quantity
     FROM public.order_items
     WHERE order_id = $1 AND product_id IS NOT NULL`,
    [orderId]
  );

  let inserted = 0;
  for (const item of items) {
    if (!item.product_id) continue;
    await dbQueryOne(
      `INSERT INTO public.inventory_web_pending
         (order_id, order_item_id, product_id, quantity, status)
       VALUES ($1, $2, $3, $4, 'open')
       RETURNING id`,
      [orderId, item.id, item.product_id, item.quantity]
    );
    inserted += 1;
  }
  return inserted;
}

export async function listOpenWebPending(): Promise<WebPendingRow[]> {
  if (!hasDatabaseEnv()) return [];

  const rows = await dbQuery<{
    id: string;
    order_id: string;
    order_item_id: string | null;
    product_id: string;
    quantity: number;
    status: string;
    created_at: string;
    matched_at: string | null;
    reference: string | null;
    slug: string | null;
    name: string | null;
    sku: string | null;
  }>(
    `SELECT w.id, w.order_id, w.order_item_id, w.product_id, w.quantity,
            w.status::text AS status, w.created_at, w.matched_at,
            o.reference, p.slug, p.name, p.sku
     FROM public.inventory_web_pending w
     JOIN public.orders o ON o.id = w.order_id
     JOIN public.products p ON p.id = w.product_id
     WHERE w.status = 'open'
     ORDER BY w.created_at ASC`
  );

  return rows.map((row) => ({
    id: row.id,
    orderId: row.order_id,
    orderItemId: row.order_item_id,
    productId: row.product_id,
    quantity: row.quantity,
    status: row.status as WebPendingStatus,
    createdAt: row.created_at,
    matchedAt: row.matched_at,
    orderReference: row.reference,
    productSlug: row.slug,
    productName: row.name,
    productSku: row.sku,
  }));
}

/** Manual "ya lo anoté en Eleventa". closes one pending row. */
export async function matchWebPendingManual(input: {
  pendingId: string;
  actorId: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!hasDatabaseEnv()) {
    return { ok: false, message: "La base operativa no está configurada." };
  }

  const row = await dbQueryOne<{
    id: string;
    product_id: string;
    quantity: number;
    status: string;
  }>(
    `SELECT id, product_id, quantity, status::text AS status
     FROM public.inventory_web_pending WHERE id = $1`,
    [input.pendingId]
  );
  if (!row) return { ok: false, message: "Pendiente no encontrado." };
  if (row.status !== "open") {
    return { ok: false, message: "Ese pendiente ya está cerrado." };
  }

  const level = await dbQueryOne<{ eleventa_on_hand: number }>(
    `SELECT eleventa_on_hand FROM public.inventory_levels WHERE product_id = $1`,
    [row.product_id]
  );

  await dbQueryOne(
    `UPDATE public.inventory_web_pending
     SET status = 'matched',
         matched_at = now(),
         matched_eleventa_on_hand = $2
     WHERE id = $1
     RETURNING id`,
    [input.pendingId, level?.eleventa_on_hand ?? null]
  );

  await recordAuditLog({
    actorId: input.actorId,
    action: "inventory.match_web_pending",
    tableName: "inventory_web_pending",
    rowId: input.pendingId,
    before: { status: "open" },
    after: { status: "matched" },
  });

  return { ok: true };
}

/**
 * When Eleventa stock drops, close open pending FIFO for that product
 * until the drop is absorbed (same unit: apartar → confirmar).
 */
export async function reconcilePendingAgainstEleventaDrop(input: {
  productId: string;
  previousEleventa: number;
  nextEleventa: number;
}): Promise<number> {
  if (!hasDatabaseEnv()) return 0;
  const drop = input.previousEleventa - input.nextEleventa;
  if (drop <= 0) return 0;

  let matched = 0;

  await withTransaction(async (query) => {
    const locked = await query<{ id: string; quantity: number }>(
      `SELECT id, quantity FROM public.inventory_web_pending
       WHERE product_id = $1 AND status = 'open'
       ORDER BY created_at ASC
       FOR UPDATE`,
      [input.productId]
    );

    let remaining = drop;
    matched = 0;

    for (const row of locked) {
      if (remaining <= 0) break;
      if (row.quantity <= remaining) {
        await query(
          `UPDATE public.inventory_web_pending
           SET status = 'matched',
               matched_at = now(),
               matched_eleventa_on_hand = $2
           WHERE id = $1`,
          [row.id, input.nextEleventa]
        );
        remaining -= row.quantity;
        matched += 1;
      } else {
        const matchQty = remaining;
        const leftQty = row.quantity - matchQty;
        await query(
          `UPDATE public.inventory_web_pending
           SET quantity = $2
           WHERE id = $1`,
          [row.id, leftQty]
        );
        await query(
          `INSERT INTO public.inventory_web_pending
             (order_id, order_item_id, product_id, quantity, status, matched_at, matched_eleventa_on_hand)
           SELECT order_id, order_item_id, product_id, $2, 'matched', now(), $3
           FROM public.inventory_web_pending WHERE id = $1`,
          [row.id, matchQty, input.nextEleventa]
        );
        remaining = 0;
        matched += 1;
      }
    }
  });

  return matched;
}

export async function cancelWebPendingForOrder(orderId: string): Promise<number> {
  if (!hasDatabaseEnv()) return 0;
  const sb = getDb();
  const { data, error } = await sb
    .from("inventory_web_pending")
    .update({ status: "cancelled" })
    .eq("order_id", orderId)
    .eq("status", "open")
    .select("id");
  if (error) return 0;
  return data?.length ?? 0;
}
