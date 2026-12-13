"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/authorize.server";
import { getDb } from "@/lib/db/client.server";
import { dbQuery, dbQueryOne } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  nextFulfillmentStatus,
  normalizeOrderStatus,
  type FulfillmentStatus,
} from "@/modules/commerce/orderLifecycle";
import { releaseInventory } from "@/modules/commerce/OrderService.server";
import { notifyOrderStatusEmail } from "@/modules/mail/OrderMail.server";

const advanceSchema = z.object({
  orderId: z.string().uuid(),
});

const setStatusSchema = z.object({
  orderId: z.string().uuid(),
  status: z.enum([
    "confirmed",
    "preparing",
    "shipped",
    "delivered",
    "cancelled",
  ]),
});

const cancelSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().trim().max(280).optional(),
});

const updateDetailsSchema = z.object({
  orderId: z.string().uuid(),
  firstName: z.string().trim().min(2).max(80),
  lastName: z.string().trim().min(2).max(80),
  customerEmail: z.union([
    z.literal(""),
    z.string().trim().email().max(160),
  ]),
  customerPhone: z.string().trim().min(7).max(30),
  customerDocument: z.union([
    z.literal(""),
    z.string().trim().regex(/^\d{6,20}$/),
  ]),
  address: z.string().trim().min(5).max(200),
  address2: z.union([z.literal(""), z.string().trim().max(120)]),
  city: z.string().trim().min(2).max(80),
  region: z.string().trim().min(2).max(80),
  notes: z.union([z.literal(""), z.string().trim().max(500)]),
});

export type OrderStatusActionResult =
  | { ok: true; status: string }
  | { ok: false; error: string };

export type OrderMutationResult =
  | { ok: true }
  | { ok: false; error: string };

const CANCELABLE = new Set([
  "pending_payment",
  "confirmed",
  "preparing",
  "shipped",
  "paid",
]);

async function transitionAndNotify(
  orderId: string,
  to: FulfillmentStatus | "cancelled",
  actor: string,
  reason = "ops_dashboard"
): Promise<OrderStatusActionResult> {
  if (!hasDatabaseEnv()) {
    return { ok: false, error: "Base de datos no disponible" };
  }

  const sb = getDb();
  const { error } = await sb.rpc("transition_order_status", {
    p_order_id: orderId,
    p_to: to,
    p_reason: reason,
    p_actor: actor,
  });

  if (error) {
    return {
      ok: false,
      error: error.message.includes("invalid_order_transition")
        ? "Ese cambio de estado no está permitido"
        : "No pudimos actualizar el pedido",
    };
  }

  if (to === "cancelled") {
    await releaseInventory(orderId);
  }

  void notifyOrderStatusEmail({ orderId, status: to });

  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");
  return { ok: true, status: to };
}

export async function advanceOrderStatusAction(
  raw: unknown
): Promise<OrderStatusActionResult> {
  const actor = await requirePermission("orders:write", "/dashboard/orders");
  const parsed = advanceSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Pedido inválido" };

  const sb = getDb();
  const { data: order } = await sb
    .from("orders")
    .select("id, status, shipping_snapshot")
    .eq("id", parsed.data.orderId)
    .maybeSingle();
  if (!order) return { ok: false, error: "Pedido no encontrado" };

  if (normalizeOrderStatus(order.status) === "pending_payment") {
    const snap =
      order.shipping_snapshot &&
      typeof order.shipping_snapshot === "object" &&
      !Array.isArray(order.shipping_snapshot)
        ? (order.shipping_snapshot as { paymentMethod?: unknown })
        : {};
    const method =
      typeof snap.paymentMethod === "string" ? snap.paymentMethod : null;

    const { data: payment } = await sb
      .from("payments")
      .select("provider, status, proof_url")
      .eq("order_id", order.id)
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

    const isManual = method === "manual" || payment?.provider === "manual";
    if (isManual) {
      return {
        ok: false,
        error:
          "Este pedido es verificación manual. Usá «Verificar comprobante» cuando el dinero haya entrado.",
      };
    }
  }

  const next =
    normalizeOrderStatus(order.status) === "pending_payment"
      ? ("confirmed" as const)
      : nextFulfillmentStatus(order.status);
  if (!next) {
    return {
      ok: false,
      error: `No hay siguiente paso desde “${normalizeOrderStatus(order.status)}”`,
    };
  }

  return transitionAndNotify(order.id, next, actor.email ?? actor.id);
}

export async function setOrderStatusAction(
  raw: unknown
): Promise<OrderStatusActionResult> {
  const actor = await requirePermission("orders:write", "/dashboard/orders");
  const parsed = setStatusSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Datos inválidos" };
  return transitionAndNotify(
    parsed.data.orderId,
    parsed.data.status,
    actor.email ?? actor.id
  );
}

/** Cancela el pedido (no borra historial) y libera reservas de inventario. */
export async function cancelOrderAction(
  raw: unknown
): Promise<OrderStatusActionResult> {
  const actor = await requirePermission("orders:write", "/dashboard/orders");
  const parsed = cancelSchema.safeParse(raw);
  if (!parsed.success) return { ok: false, error: "Pedido inválido" };

  if (!hasDatabaseEnv()) {
    return { ok: false, error: "Base de datos no disponible" };
  }

  const order = await dbQueryOne<{ id: string; status: string }>(
    `SELECT id, status::text AS status FROM public.orders WHERE id = $1`,
    [parsed.data.orderId]
  );
  if (!order) return { ok: false, error: "Pedido no encontrado" };

  const status = normalizeOrderStatus(order.status);
  if (!CANCELABLE.has(status)) {
    return {
      ok: false,
      error:
        status === "cancelled"
          ? "Este pedido ya está cancelado"
          : "No se puede cancelar un pedido entregado o reembolsado",
    };
  }

  const reason = parsed.data.reason?.trim()
    ? `ops_cancel: ${parsed.data.reason.trim()}`
    : "ops_cancel";

  return transitionAndNotify(
    order.id,
    "cancelled",
    actor.email ?? actor.id,
    reason
  );
}

/** Edita contacto y dirección de entrega (no cambia ítems ni montos). */
export async function updateOrderDetailsAction(
  raw: unknown
): Promise<OrderMutationResult> {
  await requirePermission("orders:write", "/dashboard/orders");
  const parsed = updateDetailsSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Revisá los datos del formulario" };
  }
  if (!hasDatabaseEnv()) {
    return { ok: false, error: "Base de datos no disponible" };
  }

  const data = parsed.data;
  const existing = await dbQueryOne<{
    id: string;
    status: string;
    shipping_snapshot: unknown;
  }>(
    `SELECT id, status::text AS status, shipping_snapshot
     FROM public.orders WHERE id = $1`,
    [data.orderId]
  );
  if (!existing) return { ok: false, error: "Pedido no encontrado" };

  const status = normalizeOrderStatus(existing.status);
  if (status === "cancelled" || status === "refunded") {
    return {
      ok: false,
      error: "No se puede editar un pedido cancelado o reembolsado",
    };
  }

  const prev =
    existing.shipping_snapshot &&
    typeof existing.shipping_snapshot === "object" &&
    !Array.isArray(existing.shipping_snapshot)
      ? (existing.shipping_snapshot as Record<string, unknown>)
      : {};

  const nextSnapshot = {
    ...prev,
    firstName: data.firstName,
    lastName: data.lastName,
    address: data.address,
    address2: data.address2 || undefined,
    city: data.city,
    region: data.region,
    notes: data.notes || undefined,
  };

  const email = data.customerEmail?.trim() || null;
  const document = data.customerDocument?.replace(/\D/g, "") || null;

  try {
    await dbQuery(
      `UPDATE public.orders
       SET customer_email = $2,
           customer_phone = $3,
           customer_document = $4,
           shipping_snapshot = $5::jsonb,
           updated_at = now()
       WHERE id = $1`,
      [
        data.orderId,
        email,
        data.customerPhone.trim(),
        document,
        JSON.stringify(nextSnapshot),
      ]
    );
  } catch {
    return { ok: false, error: "No pudimos guardar los cambios" };
  }

  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/customers");
  return { ok: true };
}
