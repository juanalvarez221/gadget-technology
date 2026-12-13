"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkPermission } from "@/lib/auth/authorize.server";
import { dbQueryOne } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { invalidateCatalogSnapshotCache } from "@/lib/catalog/snapshot.server";
import { enrichProductDraft } from "@/modules/admin/catalog/ProductEnrichment.server";
import { PRODUCT_CONDITIONS } from "@/modules/admin/catalog/catalogSchemas";
import type { CatalogActionState } from "@/modules/admin/catalog/catalogActionState";
import type { EnrichActionState } from "@/modules/admin/catalog/productEnrichActionState";

const EnrichInputSchema = z.object({
  name: z.string().trim().min(2).max(200),
  brand: z.string().trim().max(120).optional(),
  category: z.string().trim().max(120).optional(),
  condition: z.enum(PRODUCT_CONDITIONS),
});

export async function enrichProductDraftAction(
  _previous: EnrichActionState,
  formData: FormData
): Promise<EnrichActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: "Sin permiso de catálogo." };
  }

  const parsed = EnrichInputSchema.safeParse({
    name: String(formData.get("name") ?? ""),
    brand: String(formData.get("brand") ?? "") || undefined,
    category: String(formData.get("category") ?? "") || undefined,
    condition: String(formData.get("condition") ?? "new"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Ingresá al menos el nombre completo del producto.",
    };
  }

  const result = await enrichProductDraft(parsed.data);
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  const d = result.draft;
  return {
    status: "success",
    message: result.grounded
      ? "Borrador IA con búsqueda web. Revisá specs antes de publicar."
      : "Borrador IA listo. Confirmá números técnicos antes de publicar.",
    draft: {
      brand: d.brand,
      usageProfile: d.usageProfile,
      certainty: d.certainty,
      certaintyProfile: d.certaintyProfile,
      verdict: d.verdict,
      specsHighlight: d.specsHighlight.join(", "),
      forWho: d.forWho.join(", "),
      notForWho: d.notForWho.join(", "),
      imageUrl: d.imageUrl || undefined,
      enrichmentConfidence: d.enrichmentConfidence,
      notesForAdmin: d.notesForAdmin,
    },
  };
}

const PublishSchema = z.object({
  slug: z
    .string()
    .trim()
    .min(2)
    .max(200)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
});

/** Publish a draft product to the storefront (status → active). */
export async function publishDraftProductAction(
  _previous: CatalogActionState,
  formData: FormData
): Promise<CatalogActionState> {
  const auth = await checkPermission("catalog:write");
  if (!auth.ok) {
    return { status: "error", message: "Sin permiso de catálogo." };
  }
  if (!hasDatabaseEnv()) {
    return { status: "error", message: "Base no configurada." };
  }

  const parsed = PublishSchema.safeParse({
    slug: String(formData.get("slug") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", message: "Slug inválido." };
  }

  const row = await dbQueryOne<{
    id: string;
    slug: string;
    name: string;
    status: string;
    condition: string;
    image: string | null;
    verdict: string;
  }>(
    `SELECT p.id, p.slug, p.name, p.status::text AS status,
            p.condition::text AS condition, p.verdict,
            img.url AS image
     FROM public.products p
     LEFT JOIN LATERAL (
       SELECT url FROM public.product_images
       WHERE product_id = p.id AND is_primary = true
       ORDER BY sort_order LIMIT 1
     ) img ON true
     WHERE p.slug = $1`,
    [parsed.data.slug]
  );

  if (!row) return { status: "error", message: "Producto no encontrado." };
  if (row.status === "active") {
    return { status: "success", message: "Ya estaba publicado.", slug: row.slug };
  }

  if (!row.verdict || row.verdict.trim().length < 10) {
    return {
      status: "error",
      message: "Completá el veredicto (o generá con IA) antes de publicar.",
    };
  }

  const image = row.image ?? "";
  if (row.condition === "refurbished") {
    if (!image || image.includes("placeholder")) {
      return {
        status: "error",
        message:
          "Reacondicionado: subí fotos reales antes de publicar (no vale placeholder).",
      };
    }
  } else if (!image) {
    return { status: "error", message: "Falta imagen del producto." };
  }

  await dbQueryOne(
    `UPDATE public.products
     SET status = 'active', updated_at = now()
     WHERE id = $1
     RETURNING id`,
    [row.id]
  );

  invalidateCatalogSnapshotCache();
  revalidatePath("/dashboard/inventory");
  revalidatePath("/catalog");
  revalidatePath("/dashboard");

  return {
    status: "success",
    message: `«${row.name}» publicado en la tienda.`,
    slug: row.slug,
  };
}
