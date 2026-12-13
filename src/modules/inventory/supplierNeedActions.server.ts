"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkPermission } from "@/lib/auth/authorize.server";
import {
  markSupplierNeedOrdered,
  markSupplierNeedReceived,
} from "@/modules/inventory/SupplierNeeds.server";
import type { SupplierNeedActionState } from "@/modules/inventory/supplierNeedActionState";

const IdSchema = z.object({
  needId: z.string().uuid(),
});

export async function markSupplierOrderedAction(
  _previous: SupplierNeedActionState,
  formData: FormData
): Promise<SupplierNeedActionState> {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return {
      status: "error",
      message:
        auth.reason === "unauthenticated"
          ? "Tenés que iniciar sesión."
          : "No tenés permiso para inventario.",
    };
  }
  const parsed = IdSchema.safeParse({
    needId: String(formData.get("needId") ?? ""),
  });
  if (!parsed.success) return { status: "error", message: "Línea inválida." };
  const result = await markSupplierNeedOrdered({
    needId: parsed.data.needId,
    actorId: auth.actor.id,
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard");
  return { status: "success", message: "Marcado como pedido al proveedor." };
}

export async function markSupplierReceivedAction(
  _previous: SupplierNeedActionState,
  formData: FormData
): Promise<SupplierNeedActionState> {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return {
      status: "error",
      message:
        auth.reason === "unauthenticated"
          ? "Tenés que iniciar sesión."
          : "No tenés permiso para inventario.",
    };
  }
  const parsed = IdSchema.safeParse({
    needId: String(formData.get("needId") ?? ""),
  });
  if (!parsed.success) return { status: "error", message: "Línea inválida." };
  const result = await markSupplierNeedReceived({
    needId: parsed.data.needId,
    actorId: auth.actor.id,
  });
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard");
  return { status: "success", message: "Mercancía recibida." };
}
