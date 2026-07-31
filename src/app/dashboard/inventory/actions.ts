"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkPermission } from "@/lib/auth/authorize.server";
import {
  applyInventoryCsv,
  setInventoryOnHand,
} from "@/modules/admin/inventory/InventoryService.server";
import { parseNonNegativeInt } from "@/modules/admin/inventory/inventoryMath";

export interface InventoryActionState {
  status: "idle" | "success" | "error";
  message?: string;
  slug?: string;
}

export const INITIAL_INVENTORY_ACTION_STATE: InventoryActionState = {
  status: "idle",
};

const SetOnHandSchema = z.object({
  slug: z.string().trim().min(1).max(200),
  onHand: z.number().int().min(0).max(1_000_000),
});

export async function setInventoryOnHandAction(
  _previous: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return {
      status: "error",
      message:
        auth.reason === "unauthenticated"
          ? "Tenés que iniciar sesión."
          : "No tenés permiso para editar inventario.",
    };
  }

  const onHandRaw = parseNonNegativeInt(formData.get("onHand"));
  const parsed = SetOnHandSchema.safeParse({
    slug: formData.get("slug"),
    onHand: onHandRaw,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisá el slug y una cantidad entera ≥ 0.",
    };
  }

  const result = await setInventoryOnHand({
    productSlug: parsed.data.slug,
    onHand: parsed.data.onHand,
    actorId: auth.actor.id,
  });

  if (!result.ok) {
    return { status: "error", message: result.message, slug: parsed.data.slug };
  }

  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard");
  return {
    status: "success",
    message: `Stock de «${result.slug}» actualizado a ${result.onHand} (disponible ${result.available}).`,
    slug: result.slug,
  };
}

export async function importInventoryCsvAction(
  _previous: InventoryActionState,
  formData: FormData
): Promise<InventoryActionState> {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return {
      status: "error",
      message:
        auth.reason === "unauthenticated"
          ? "Tenés que iniciar sesión."
          : "No tenés permiso para editar inventario.",
    };
  }

  const csvText = String(formData.get("csvText") ?? "");
  const result = await applyInventoryCsv({
    csvText,
    actorId: auth.actor.id,
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard");

  const failNote =
    result.failed.length > 0
      ? ` ${result.failed.length} fila(s) fallaron (ej. ${result.failed[0]?.slug}: ${result.failed[0]?.message}).`
      : "";

  return {
    status: "success",
    message: `Importación lista: ${result.applied} producto(s) actualizados.${failNote}`,
  };
}
