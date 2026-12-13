import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool.server";
import { hasDatabaseEnv, getServerEnv } from "@/lib/env.server";
import { recordAuditLog } from "@/lib/auth/authorize.server";
import { logger } from "@/lib/observability/logger";
import { splitFulfillment } from "@/modules/inventory/supplierNeedsMath";
import { isTransactionalEmailConfigured } from "@/modules/mail/emailConfig.server";
import { sendTransactionalEmail } from "@/modules/mail/MailTransport.server";

export type SupplierNeedStatus = "open" | "ordered" | "received" | "cancelled";

export interface SupplierNeedRow {
  id: string;
  orderId: string;
  orderItemId: string | null;
  productId: string;
  quantity: number;
  status: SupplierNeedStatus;
  createdAt: string;
  orderedAt: string | null;
  receivedAt: string | null;
  orderReference: string | null;
  productSlug: string | null;
  productName: string | null;
  productSku: string | null;
}

function mapRow(row: {
  id: string;
  order_id: string;
  order_item_id: string | null;
  product_id: string;
  quantity: number;
  status: string;
  created_at: string;
  ordered_at: string | null;
  received_at: string | null;
  reference: string | null;
  slug: string | null;
  name: string | null;
  sku: string | null;
}): SupplierNeedRow {
  return {
    id: row.id,
    orderId: row.order_id,
    orderItemId: row.order_item_id,
    productId: row.product_id,
    quantity: row.quantity,
    status: row.status as SupplierNeedStatus,
    createdAt: row.created_at,
    orderedAt: row.ordered_at,
    receivedAt: row.received_at,
    orderReference: row.reference,
    productSlug: row.slug,
    productName: row.name,
    productSku: row.sku,
  };
}

export async function listOpenSupplierNeeds(): Promise<SupplierNeedRow[]> {
  if (!hasDatabaseEnv()) return [];
  const rows = await dbQuery<{
    id: string;
    order_id: string;
    order_item_id: string | null;
    product_id: string;
    quantity: number;
    status: string;
    created_at: string;
    ordered_at: string | null;
    received_at: string | null;
    reference: string | null;
    slug: string | null;
    name: string | null;
    sku: string | null;
  }>(
    `SELECT n.id, n.order_id, n.order_item_id, n.product_id, n.quantity,
            n.status::text AS status, n.created_at, n.ordered_at, n.received_at,
            o.reference, p.slug, p.name, p.sku
     FROM public.supplier_order_needs n
     JOIN public.orders o ON o.id = n.order_id
     JOIN public.products p ON p.id = n.product_id
     WHERE n.status IN ('open', 'ordered')
     ORDER BY
       CASE n.status WHEN 'open' THEN 0 ELSE 1 END,
       n.created_at ASC`
  );
  return rows.map(mapRow);
}

export async function countOpenSupplierNeeds(): Promise<number> {
  if (!hasDatabaseEnv()) return 0;
  const row = await dbQueryOne<{ n: string | number }>(
    `SELECT count(*)::int AS n
     FROM public.supplier_order_needs
     WHERE status = 'open'`
  );
  return Number(row?.n ?? 0);
}

/**
 * After reservations: open a supplier need for each line whose qty exceeds
 * what bodega covered. Idempotent per order_item_id.
 */
export async function openSupplierNeedsForOrder(orderId: string): Promise<number> {
  if (!hasDatabaseEnv()) return 0;

  const items = await dbQuery<{
    id: string;
    product_id: string | null;
    quantity: number;
  }>(
    `SELECT oi.id, oi.product_id, oi.quantity
     FROM public.order_items oi
     WHERE oi.order_id = $1 AND oi.product_id IS NOT NULL
     ORDER BY oi.created_at ASC`,
    [orderId]
  );

  const reservedByProduct = new Map<string, number>();
  const reservedRows = await dbQuery<{ product_id: string; quantity: number }>(
    `SELECT product_id, coalesce(sum(quantity), 0)::int AS quantity
     FROM public.inventory_reservations
     WHERE order_id = $1
       AND released_at IS NULL
       AND committed_at IS NULL
     GROUP BY product_id`,
    [orderId]
  );
  for (const row of reservedRows) {
    reservedByProduct.set(row.product_id, Number(row.quantity));
  }

  const remainingStock = new Map(reservedByProduct);
  let inserted = 0;
  for (const item of items) {
    if (!item.product_id) continue;

    const existing = await dbQueryOne<{ id: string }>(
      `SELECT id FROM public.supplier_order_needs WHERE order_item_id = $1 LIMIT 1`,
      [item.id]
    );
    if (existing) continue;

    const left = remainingStock.get(item.product_id) ?? 0;
    const split = splitFulfillment({
      quantity: item.quantity,
      sellable: left,
    });
    remainingStock.set(item.product_id, Math.max(0, left - split.fromStock));

    if (split.fromSupplier <= 0) continue;

    const insertedRow = await dbQueryOne<{ id: string }>(
      `INSERT INTO public.supplier_order_needs
         (order_id, order_item_id, product_id, quantity, status)
       VALUES ($1, $2, $3, $4, 'open')
       RETURNING id`,
      [orderId, item.id, item.product_id, split.fromSupplier]
    );
    if (insertedRow) inserted += 1;
  }

  if (inserted > 0) {
    void notifyOpsSupplierNeed(orderId);
  }
  return inserted;
}

export async function markSupplierNeedOrdered(input: {
  needId: string;
  actorId: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!hasDatabaseEnv()) {
    return { ok: false, message: "La base operativa no está configurada." };
  }
  const row = await dbQueryOne<{ id: string; status: string }>(
    `UPDATE public.supplier_order_needs
     SET status = 'ordered', ordered_at = now()
     WHERE id = $1 AND status = 'open'
     RETURNING id, status::text AS status`,
    [input.needId]
  );
  if (!row) return { ok: false, message: "Esa línea ya no está abierta." };
  await recordAuditLog({
    actorId: input.actorId,
    action: "inventory.supplier_need_ordered",
    tableName: "supplier_order_needs",
    rowId: row.id,
    before: { status: "open" },
    after: { status: "ordered" },
  });
  return { ok: true };
}

export async function markSupplierNeedReceived(input: {
  needId: string;
  actorId: string;
}): Promise<{ ok: true } | { ok: false; message: string }> {
  if (!hasDatabaseEnv()) {
    return { ok: false, message: "La base operativa no está configurada." };
  }
  const row = await dbQueryOne<{ id: string; status: string }>(
    `UPDATE public.supplier_order_needs
     SET status = 'received', received_at = now(),
         ordered_at = coalesce(ordered_at, now())
     WHERE id = $1 AND status IN ('open', 'ordered')
     RETURNING id, status::text AS status`,
    [input.needId]
  );
  if (!row) return { ok: false, message: "Esa línea ya no está pendiente." };
  await recordAuditLog({
    actorId: input.actorId,
    action: "inventory.supplier_need_received",
    tableName: "supplier_order_needs",
    rowId: row.id,
    before: null,
    after: { status: "received" },
  });
  return { ok: true };
}

async function notifyOpsSupplierNeed(orderId: string): Promise<void> {
  try {
    const env = getServerEnv();
    const to = (env.opsNotifyEmail ?? env.emailReplyTo ?? "").trim().toLowerCase();
    if (!to.includes("@")) {
      logger.info("inventory.supplier_need_opened", { orderId });
      return;
    }

    const order = await dbQueryOne<{ reference: string }>(
      `SELECT reference FROM public.orders WHERE id = $1`,
      [orderId]
    );
    const lines = await listOpenSupplierNeeds();
    const forOrder = lines.filter((l) => l.orderId === orderId);
    if (forOrder.length === 0) return;

    const bodyLines = forOrder
      .map(
        (l) =>
          `• ${l.quantity} × ${l.productName ?? l.productSlug} (${l.productSku ?? "s/sku"})`
      )
      .join("\n");
    const reference = order?.reference ?? orderId;
    const subject = `Pedir al proveedor · ${reference}`;
      const text = `Pedido web ${reference}: el cliente ya compró y estas unidades no salen de bodega.\n\n${bodyLines}\n\nInventario → Pedir al proveedor.`;

    if (!isTransactionalEmailConfigured()) {
      logger.info("inventory.supplier_need_notify_skipped", { reference });
      return;
    }

    await sendTransactionalEmail({
      to,
      subject,
      text,
      html: `<p>Pedido web <strong>${reference}</strong>: el cliente ya compró y estas unidades no salen de bodega:</p><pre>${bodyLines}</pre><p>Inventario → Pedir al proveedor.</p>`,
      tags: [
        { name: "template", value: "supplier_need" },
        { name: "reference", value: reference.slice(0, 48) },
      ],
    });
  } catch (error) {
    logger.warn("inventory.supplier_need_notify_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
  }
}
