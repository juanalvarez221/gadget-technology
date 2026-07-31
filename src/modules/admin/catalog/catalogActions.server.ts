"use server";

import { revalidatePath } from "next/cache";
import { checkPermission } from "@/lib/auth/authorize.server";
import { invalidateCatalogSnapshotCache } from "@/lib/catalog/snapshot.server";
import {
  createCategory,
  createProduct,
  updateCategory,
} from "@/modules/admin/catalog/CatalogService.server";
import {
  createCategorySchema,
  createProductSchema,
  updateCategorySchema,
} from "@/modules/admin/catalog/catalogSchemas";

export interface CatalogActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export const INITIAL_CATALOG_ACTION_STATE: CatalogActionState = {
  status: "idle",
};

const FORBIDDEN_MESSAGE = "No tenés permiso para editar el catálogo.";
const UNAUTHENTICATED_MESSAGE = "Tenés que iniciar sesión.";

function denialMessage(reason: "unauthenticated" | "forbidden" | "auth_unavailable"): string {
  if (reason === "unauthenticated") return UNAUTHENTICATED_MESSAGE;
  if (reason === "auth_unavailable") return "La base operativa no está configurada.";
  return FORBIDDEN_MESSAGE;
}

function readFormValues(formData: FormData, keys: readonly string[]): Record<string, string> {
  const values: Record<string, string> = {};
  for (const key of keys) {
    values[key] = String(formData.get(key) ?? "");
  }
  return values;
}

export async function createCategoryAction(
  _previous: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: denialMessage(auth.reason) };
  }

  const parsed = createCategorySchema.safeParse(
    readFormValues(formData, [
      "name",
      "slug",
      "description",
      "insight",
      "icon",
      "coverImage",
      "coverImageHover",
      "sortOrder",
    ])
  );
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos de la categoría.",
    };
  }

  const result = await createCategory(parsed.data, auth.actor.id);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  invalidateCatalogSnapshotCache();
  revalidatePath("/dashboard/catalog");
  revalidatePath("/dashboard");
  return {
    status: "success",
    message: `Categoría «${result.data.name}» creada (slug: ${result.data.slug}).`,
  };
}

export async function updateCategoryAction(
  _previous: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: denialMessage(auth.reason) };
  }

  const parsed = updateCategorySchema.safeParse(
    readFormValues(formData, [
      "slug",
      "name",
      "description",
      "insight",
      "icon",
      "coverImage",
      "coverImageHover",
      "sortOrder",
    ])
  );
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos de la categoría.",
    };
  }

  const result = await updateCategory(parsed.data, auth.actor.id);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  invalidateCatalogSnapshotCache();
  revalidatePath("/dashboard/catalog");
  revalidatePath("/dashboard");
  return {
    status: "success",
    message: `Categoría «${result.data.name}» actualizada.`,
  };
}

export async function createProductAction(
  _previous: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: denialMessage(auth.reason) };
  }

  const parsed = createProductSchema.safeParse(
    readFormValues(formData, [
      "name",
      "slug",
      "brand",
      "category",
      "priceCop",
      "condition",
      "usageProfile",
      "certainty",
      "certaintyProfile",
      "verdict",
      "variant",
      "image",
      "specsHighlight",
      "forWho",
      "notForWho",
    ])
  );
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos del producto.",
    };
  }

  const result = await createProduct(parsed.data, auth.actor.id);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  invalidateCatalogSnapshotCache();
  revalidatePath("/dashboard/catalog");
  revalidatePath("/dashboard");
  revalidatePath("/catalog");
  revalidatePath("/catalog/[category]", "page");
  return {
    status: "success",
    message: `Producto «${result.data.name}» creado en «${result.data.category}».`,
  };
}
