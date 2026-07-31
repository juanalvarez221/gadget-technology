"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/authorize.server";
import { getDb } from "@/lib/db/client.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  nextFulfillmentStatus,
  normalizeOrderStatus,
  type FulfillmentStatus,
} from "@/modules/commerce/orderLifecycle";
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

export type OrderStatusActionResult =
  | { ok: true; status: string }
  | { ok: false; error: string };

async function transitionAndNotify(
  orderId: string,
  to: FulfillmentStatus | "cancelled",
  actor: string
): Promise<OrderStatusActionResult> {
  if (!hasDatabaseEnv()) {
    return { ok: false, error: "Base de datos no disponible" };
  }

  const sb = getDb();
  const { error } = await sb.rpc("transition_order_status", {
    p_order_id: orderId,
    p_to: to,
    p_reason: "ops_dashboard",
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

  void notifyOrderStatusEmail({ orderId, status: to });

  revalidatePath("/dashboard/orders");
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
    .select("id, status")
    .eq("id", parsed.data.orderId)
    .maybeSingle();
  if (!order) return { ok: false, error: "Pedido no encontrado" };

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
