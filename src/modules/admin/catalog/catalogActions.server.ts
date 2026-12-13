"use server";

import { revalidatePath } from "next/cache";
import { checkPermission } from "@/lib/auth/authorize.server";
import { invalidateCatalogSnapshotCache } from "@/lib/catalog/snapshot.server";
import {
  archiveProduct,
  createCategory,
  createProduct,
  deleteCategory,
  syncProductGallery,
  updateCategory,
  updateProduct,
} from "@/modules/admin/catalog/CatalogService.server";
import { getInventoryProductBySlug } from "@/lib/dashboard/queries.server";
import {
  archiveProductSchema,
  createCategorySchema,
  createProductSchema,
  deleteCategorySchema,
  slugify,
  updateCategorySchema,
  updateProductSchema,
} from "@/modules/admin/catalog/catalogSchemas";
import { PRODUCT_GALLERY_MAX_TOTAL, stripImageQuery } from "@/lib/productImageUpload";
import {
  persistRemoteProductImage,
  saveGalleryImagesFromFormData,
  saveProductImageFromFormData,
} from "@/modules/admin/catalog/productImageUpload.server";
import type { CatalogActionState } from "@/modules/admin/catalog/catalogActionState";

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
  values.supplierOrderable =
    formData.get("supplierOrderable") === "true" ? "true" : "false";
  return values;
}

function revalidateCatalogPaths(productSlug?: string) {
  invalidateCatalogSnapshotCache();
  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard/inventory/[slug]", "page");
  revalidatePath("/dashboard/inventory/nuevo");
  if (productSlug) {
    revalidatePath(`/dashboard/inventory/${productSlug}`);
    revalidatePath(`/product/${productSlug}`);
  }
  revalidatePath("/dashboard/catalog");
  revalidatePath("/dashboard");
  revalidatePath("/catalog");
  revalidatePath("/catalog/[category]", "page");
  revalidatePath("/product/[slug]", "page");
}

const PRODUCT_KEYS = [
  "name",
  "slug",
  "sku",
  "brand",
  "category",
  "priceCop",
  "costCop",
  "supplierOrderable",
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
] as const;

async function applyUploadedImage(
  formData: FormData,
  values: Record<string, string>
): Promise<{ ok: true; image: string } | { ok: false; message: string }> {
  const stem = values.slug?.trim() || slugify(values.name ?? "");
  const uploaded = await saveProductImageFromFormData(formData, stem);
  if (uploaded.ok) return { ok: true, image: uploaded.url };
  if (uploaded.reason === "invalid") {
    return { ok: false, message: uploaded.message };
  }
  const existing = stripImageQuery((values.image ?? "").trim());
  if (!existing) {
    return { ok: false, message: "Pegá o subí una foto del producto." };
  }
  if (/^https:\/\//i.test(existing)) {
    const remote = await persistRemoteProductImage(existing, stem);
    if (!remote.ok) {
      return {
        ok: false,
        message:
          remote.reason === "invalid"
            ? remote.message
            : "Subí una foto del producto.",
      };
    }
    return { ok: true, image: remote.url };
  }
  return { ok: true, image: existing };
}

function isNonEmptyFile(value: FormDataEntryValue): boolean {
  return typeof value === "object" && "size" in value && (value as File).size > 0;
}

async function applyGallery(
  formData: FormData,
  slug: string,
  actorId: string
): Promise<{ ok: true } | { ok: false; message: string }> {
  const removeUrls = formData
    .getAll("removeGallery")
    .map((value) => String(value).trim())
    .filter(Boolean);
  const incoming = formData.getAll("galleryFiles").filter(isNonEmptyFile).length;
  if (removeUrls.length === 0 && incoming === 0) return { ok: true };

  const current = await getInventoryProductBySlug(slug);
  const remaining = (current?.gallery ?? []).filter(
    (url) => !removeUrls.includes(url)
  );
  if (remaining.length + incoming > PRODUCT_GALLERY_MAX_TOTAL) {
    return {
      ok: false,
      message: `Máximo ${PRODUCT_GALLERY_MAX_TOTAL} fotos extra en la ficha.`,
    };
  }

  const saved = await saveGalleryImagesFromFormData(formData, slug);
  if (!saved.ok) return saved;

  const synced = await syncProductGallery(slug, saved.urls, removeUrls, actorId);
  if (!synced.ok) return { ok: false, message: synced.message };
  return { ok: true };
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

  revalidateCatalogPaths();
  return {
    status: "success",
    message: `Categoría «${result.data.name}» creada.`,
    slug: result.data.slug,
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

  revalidateCatalogPaths();
  return {
    status: "success",
    message: `Categoría «${result.data.name}» actualizada.`,
    slug: result.data.slug,
  };
}

export async function deleteCategoryAction(
  _previous: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: denialMessage(auth.reason) };
  }

  const parsed = deleteCategorySchema.safeParse({
    slug: String(formData.get("slug") ?? ""),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Slug inválido.",
    };
  }

  const result = await deleteCategory(parsed.data, auth.actor.id);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidateCatalogPaths();
  return {
    status: "success",
    message: `Categoría eliminada.`,
    slug: result.data.slug,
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

  const values = readFormValues(formData, PRODUCT_KEYS);
  const image = await applyUploadedImage(formData, values);
  if (!image.ok) {
    return { status: "error", message: image.message };
  }
  values.image = image.image;

  const parsed = createProductSchema.safeParse(values);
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

  const gallery = await applyGallery(formData, result.data.slug, auth.actor.id);
  revalidateCatalogPaths(result.data.slug);
  return {
    status: "success",
    message: gallery.ok
      ? `Producto «${result.data.name}» creado y guardado.`
      : `Producto «${result.data.name}» creado. Fotos extra: ${gallery.message}`,
    slug: result.data.slug,
  };
}

export async function updateProductAction(
  _previous: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: denialMessage(auth.reason) };
  }

  const values = readFormValues(formData, PRODUCT_KEYS);
  const image = await applyUploadedImage(formData, values);
  if (!image.ok) {
    return { status: "error", message: image.message };
  }
  values.image = image.image;

  const parsed = updateProductSchema.safeParse(values);
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos del producto.",
    };
  }

  const result = await updateProduct(parsed.data, auth.actor.id);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  const gallery = await applyGallery(formData, result.data.slug, auth.actor.id);
  revalidateCatalogPaths(result.data.slug);
  return {
    status: "success",
    message: gallery.ok
      ? `Producto «${result.data.name}» actualizado y guardado.`
      : `Producto «${result.data.name}» actualizado. Fotos extra: ${gallery.message}`,
    slug: result.data.slug,
  };
}

export async function archiveProductAction(
  _previous: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: denialMessage(auth.reason) };
  }

  const parsed = archiveProductSchema.safeParse({
    slug: String(formData.get("slug") ?? ""),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Slug inválido.",
    };
  }

  const result = await archiveProduct(parsed.data, auth.actor.id);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidateCatalogPaths(result.data.slug);
  return {
    status: "success",
    message: `Producto «${result.data.name}» archivado.`,
    slug: result.data.slug,
  };
}

export async function loadCatalogProductAction(slug: string) {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) return null;
  const cleaned = slug.trim().slice(0, 200);
  if (cleaned.length < 1) return null;
  return getInventoryProductBySlug(cleaned);
}
