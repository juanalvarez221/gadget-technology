import "server-only";
import { getDb } from "@/lib/db/client.server";
import { dbQueryOne, withTransaction } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { recordAuditLog } from "@/lib/auth/authorize.server";
import {
  slugify,
  splitList,
  type CreateCategoryInput,
  type CreateProductInput,
  type UpdateCategoryInput,
} from "@/modules/admin/catalog/catalogSchemas";

/**
 * Writes for the admin catalog surface (categories + products). Mirrors the
 * inventory module's shape: typed failure reasons, best-effort audit log,
 * never trusts client input beyond what the caller already validated with
 * zod. Every write requires `catalog:write`, checked by the caller.
 */

export type CatalogWriteFailure =
  | "db_unavailable"
  | "invalid_slug"
  | "duplicate_slug"
  | "category_not_found"
  | "db_error";

export type CatalogWriteResult<T> =
  | { ok: true; data: T }
  | { ok: false; reason: CatalogWriteFailure; message: string };

export interface CategoryDTO {
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  insight: string | null;
  coverImage: string | null;
  coverImageHover: string | null;
  sortOrder: number;
}

export interface CreatedProductDTO {
  slug: string;
  name: string;
  category: string;
  priceCop: number;
}

function messageFor(reason: CatalogWriteFailure): string {
  switch (reason) {
    case "db_unavailable":
      return "La base operativa no está configurada.";
    case "invalid_slug":
      return "No pudimos generar un slug válido a partir del nombre.";
    case "duplicate_slug":
      return "Ya existe un registro con ese slug.";
    case "category_not_found":
      return "La categoría indicada no existe.";
    case "db_error":
      return "No se pudo guardar. Probá de nuevo.";
  }
}

function isUniqueViolation(error: unknown): boolean {
  return Boolean(
    error && typeof error === "object" && "code" in error && (error as { code: unknown }).code === "23505"
  );
}

function isForeignKeyViolation(error: unknown): boolean {
  return Boolean(
    error && typeof error === "object" && "code" in error && (error as { code: unknown }).code === "23503"
  );
}

type CategoryRow = {
  slug: string;
  name: string;
  icon: string | null;
  description: string | null;
  insight: string | null;
  cover_image: string | null;
  cover_image_hover: string | null;
  sort_order: number;
};

function toCategoryDTO(row: CategoryRow): CategoryDTO {
  return {
    slug: row.slug,
    name: row.name,
    icon: row.icon,
    description: row.description,
    insight: row.insight,
    coverImage: row.cover_image,
    coverImageHover: row.cover_image_hover,
    sortOrder: row.sort_order,
  };
}

export async function createCategory(
  input: CreateCategoryInput,
  actorId: string
): Promise<CatalogWriteResult<CategoryDTO>> {
  if (!hasDatabaseEnv()) {
    return { ok: false, reason: "db_unavailable", message: messageFor("db_unavailable") };
  }

  const slug = (input.slug?.trim() || slugify(input.name)).slice(0, 120);
  if (slug.length < 2) {
    return { ok: false, reason: "invalid_slug", message: messageFor("invalid_slug") };
  }

  const admin = getDb();
  const { data, error } = await admin
    .from<CategoryRow>("categories")
    .insert({
      slug,
      name: input.name.trim(),
      icon: input.icon?.trim() || null,
      description: input.description?.trim() || null,
      insight: input.insight?.trim() || null,
      cover_image: input.coverImage?.trim() || null,
      cover_image_hover: input.coverImageHover?.trim() || null,
      sort_order: input.sortOrder ?? 0,
    })
    .select("slug, name, icon, description, insight, cover_image, cover_image_hover, sort_order")
    .single();

  if (error || !data) {
    if (isUniqueViolation(error)) {
      return { ok: false, reason: "duplicate_slug", message: messageFor("duplicate_slug") };
    }
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }

  await recordAuditLog({
    actorId,
    action: "catalog.create_category",
    tableName: "categories",
    rowId: data.slug,
    before: null,
    after: { ...data },
  });

  return { ok: true, data: toCategoryDTO(data) };
}

export async function updateCategory(
  input: UpdateCategoryInput,
  actorId: string
): Promise<CatalogWriteResult<CategoryDTO>> {
  if (!hasDatabaseEnv()) {
    return { ok: false, reason: "db_unavailable", message: messageFor("db_unavailable") };
  }

  const admin = getDb();
  const { data: before } = await admin
    .from<CategoryRow>("categories")
    .select("slug, name, icon, description, insight, cover_image, cover_image_hover, sort_order")
    .eq("slug", input.slug)
    .maybeSingle();

  if (!before) {
    return { ok: false, reason: "category_not_found", message: messageFor("category_not_found") };
  }

  const { data, error } = await admin
    .from<CategoryRow>("categories")
    .update({
      name: input.name.trim(),
      icon: input.icon?.trim() || null,
      description: input.description?.trim() || null,
      insight: input.insight?.trim() || null,
      cover_image: input.coverImage?.trim() || null,
      cover_image_hover: input.coverImageHover?.trim() || null,
      sort_order: input.sortOrder ?? before.sort_order,
      updated_at: new Date().toISOString(),
    })
    .eq("slug", input.slug)
    .select("slug, name, icon, description, insight, cover_image, cover_image_hover, sort_order")
    .single();

  if (error || !data) {
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }

  await recordAuditLog({
    actorId,
    action: "catalog.update_category",
    tableName: "categories",
    rowId: data.slug,
    before: { ...before },
    after: { ...data },
  });

  return { ok: true, data: toCategoryDTO(data) };
}

export async function createProduct(
  input: CreateProductInput,
  actorId: string
): Promise<CatalogWriteResult<CreatedProductDTO>> {
  if (!hasDatabaseEnv()) {
    return { ok: false, reason: "db_unavailable", message: messageFor("db_unavailable") };
  }

  const category = await dbQueryOne<{ slug: string }>(
    `SELECT slug FROM public.categories WHERE slug = $1`,
    [input.category]
  );
  if (!category) {
    return { ok: false, reason: "category_not_found", message: messageFor("category_not_found") };
  }

  const slug = (input.slug?.trim() || slugify(input.name)).slice(0, 200);
  if (slug.length < 2) {
    return { ok: false, reason: "invalid_slug", message: messageFor("invalid_slug") };
  }

  const specsHighlight = splitList(input.specsHighlight);
  const forWho = splitList(input.forWho);
  const notForWho = splitList(input.notForWho);

  try {
    const created = await withTransaction(async (query) => {
      const [product] = await query<{ id: string; slug: string; name: string; category: string }>(
        `INSERT INTO public.products
           (slug, name, brand, category, condition, usage_profile, certainty,
            certainty_profile, verdict, variant, for_who, not_for_who, specs_highlight)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)
         RETURNING id, slug, name, category`,
        [
          slug,
          input.name.trim(),
          input.brand.trim(),
          input.category,
          input.condition,
          input.usageProfile,
          input.certainty,
          input.certaintyProfile?.trim() || "",
          input.verdict?.trim() || "",
          input.variant,
          forWho,
          notForWho,
          specsHighlight,
        ]
      );
      if (!product) throw new Error("insert_failed");

      await query(
        `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
         VALUES ($1, $2, 0, true)`,
        [product.id, input.image.trim()]
      );

      await query(
        `INSERT INTO public.product_prices (product_id, amount_cop)
         VALUES ($1, $2)`,
        [product.id, input.priceCop]
      );

      await query(
        `INSERT INTO public.inventory_levels (product_id, on_hand, reserved)
         VALUES ($1, 0, 0)`,
        [product.id]
      );

      return product;
    });

    await recordAuditLog({
      actorId,
      action: "catalog.create_product",
      tableName: "products",
      rowId: created.id,
      before: null,
      after: {
        slug: created.slug,
        name: created.name,
        category: created.category,
        price_cop: input.priceCop,
      },
    });

    return {
      ok: true,
      data: { slug: created.slug, name: created.name, category: created.category, priceCop: input.priceCop },
    };
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { ok: false, reason: "duplicate_slug", message: messageFor("duplicate_slug") };
    }
    if (isForeignKeyViolation(error)) {
      return { ok: false, reason: "category_not_found", message: messageFor("category_not_found") };
    }
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }
}
