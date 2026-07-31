"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkPermission } from "@/lib/auth/authorize.server";
import {
  applyInventoryCsv,
  setInventoryOnHand,
} from "@/modules/admin/inventory/InventoryService.server";
import {
  commitInventoryImport,
  previewInventoryImport,
  type InventoryImportPreview,
} from "@/modules/admin/inventory/InventoryImport.server";
import { parseNonNegativeInt } from "@/modules/admin/inventory/inventoryMath";
import { INVENTORY_IMPORT_LIMITS } from "@/modules/admin/inventory/inventoryMath";

export interface InventoryActionState {
  status: "idle" | "success" | "error";
  message?: string;
  slug?: string;
  preview?: InventoryImportPreview;
  token?: string;
}

export const INITIAL_INVENTORY_ACTION_STATE: InventoryActionState = {
  status: "idle",
};

const SetOnHandSchema = z.object({
  slug: z.string().trim().min(1).max(200),
  onHand: z.number().int().min(0).max(1_000_000),
});

const ModeSchema = z.enum(["set", "delta"]);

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
    message: `«${result.slug}» → ${result.onHand} en bodega (${result.available} disponibles).`,
    slug: result.slug,
  };
}

/** @deprecated Prefer preview + commit flow. Kept for simple paste. */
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
      ? ` ${result.failed.length} fila(s) con error.`
      : "";

  return {
    status: "success",
    message: `${result.applied} actualizado(s).${failNote}`,
  };
}

async function readUpload(formData: FormData): Promise<{
  text?: string;
  file?: { buffer: Buffer; filename: string; mime: string };
}> {
  const file = formData.get("file");
  if (file && typeof file === "object" && "arrayBuffer" in file) {
    const blob = file as File;
    if (blob.size > 0) {
      if (blob.size > INVENTORY_IMPORT_LIMITS.maxBytes) {
        throw new Error(
          `Archivo demasiado grande (máx ${Math.floor(INVENTORY_IMPORT_LIMITS.maxBytes / 1000)} KB).`
        );
      }
      const buffer = Buffer.from(await blob.arrayBuffer());
      return {
        file: {
          buffer,
          filename: blob.name || "upload.bin",
          mime: blob.type || "application/octet-stream",
        },
      };
    }
  }
  const text = String(formData.get("payloadText") ?? "").trim();
  return { text: text || undefined };
}

export async function previewInventoryImportAction(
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

  const modeParsed = ModeSchema.safeParse(formData.get("mode") ?? "set");
  const defaultMode = modeParsed.success ? modeParsed.data : "set";

  let source: Awaited<ReturnType<typeof readUpload>>;
  try {
    source = await readUpload(formData);
  } catch (error) {
    return {
      status: "error",
      message: error instanceof Error ? error.message : "Archivo inválido.",
    };
  }

  if (!source.text && !source.file) {
    return {
      status: "error",
      message: "Subí un archivo o pegá CSV / JSON.",
    };
  }

  const result = await previewInventoryImport({
    actorId: auth.actor.id,
    text: source.text,
    file: source.file,
    defaultMode,
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  return {
    status: "success",
    message: `Vista previa: ${result.preview.okCount} listos, ${result.preview.errorCount} con error.`,
    preview: {
      ...result.preview,
      // Cap UI payload
      rows: result.preview.rows.slice(0, 100),
    },
    token: result.token,
  };
}

export async function commitInventoryImportAction(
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

  const token = String(formData.get("token") ?? "").trim();
  if (!token) {
    return { status: "error", message: "Falta el token de vista previa." };
  }

  const result = await commitInventoryImport({
    actorId: auth.actor.id,
    token,
  });

  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard");

  const failNote =
    result.failed.length > 0 ? ` ${result.failed.length} no se aplicaron.` : "";

  return {
    status: "success",
    message: `Importación aplicada: ${result.applied} producto(s).${failNote}`,
  };
}
