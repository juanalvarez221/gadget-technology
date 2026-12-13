"use server";

import { revalidatePath } from "next/cache";
import { checkPermission } from "@/lib/auth/authorize.server";
import { syncEleventaFromCsvText } from "@/modules/inventory/EleventaSync.server";
import type { EleventaSyncActionState } from "@/modules/inventory/eleventaSyncActionState";

export async function syncEleventaCsvAction(
  _previous: EleventaSyncActionState,
  formData: FormData
): Promise<EleventaSyncActionState> {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return {
      status: "error",
      message: "No tenés permiso para sincronizar inventario.",
    };
  }

  const file = formData.get("file");
  const pasted = String(formData.get("payloadText") ?? "");
  let text = pasted.trim();

  if (file instanceof File && file.size > 0) {
    if (file.size > 2_000_000) {
      return { status: "error", message: "Archivo demasiado grande (máx 2 MB)." };
    }
    text = Buffer.from(await file.arrayBuffer()).toString("utf8");
  }

  if (!text) {
    return {
      status: "error",
      message: "Subí o pegá el export de Eleventa (CSV/TSV).",
    };
  }

  try {
    const result = await syncEleventaFromCsvText(text);
    revalidatePath("/dashboard/inventory");
    revalidatePath("/dashboard");
    return {
      status: "success",
      message: `Sync: ${result.updated} actualizados · ${result.createdDrafts} borradores · ${result.matchedPending} pendientes cerrados.`,
    };
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Sync falló.",
    };
  }
}
