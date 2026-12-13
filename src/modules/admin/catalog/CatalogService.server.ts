import "server-only";
import { getDb } from "@/lib/db/client.server";
import { dbQueryOne, withTransaction } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { recordAuditLog } from "@/lib/auth/authorize.server";
import {
  slugify,
  splitList,
  type ArchiveProductInput,
  type CreateCategoryInput,
  type CreateProductInput,
  type DeleteCategoryInput,
  type UpdateCategoryInput,
  type UpdateProductInput,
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
  | "product_not_found"
  | "category_has_products"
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
      return "Ya existe un producto con esa URL o SKU.";
    case "category_not_found":
      return "La categoría indicada no existe.";
    case "product_not_found":
      return "El producto no existe.";
    case "category_has_products":
      return "La categoría tiene productos. Movélos o archiválos antes de eliminarla.";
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
           (slug, sku, name, brand, category, condition, usage_profile, certainty,
            certainty_profile, verdict, variant, for_who, not_for_who, specs_highlight,
            cost_cop, supplier_orderable)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         RETURNING id, slug, name, category`,
        [
          slug,
          input.sku?.trim() || null,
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
          input.costCop,
          input.supplierOrderable !== false,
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

export async function updateProduct(
  input: UpdateProductInput,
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

  const existing = await dbQueryOne<{
    id: string;
    slug: string;
    name: string;
    category: string;
    price_cop: number;
  }>(
    `SELECT p.id, p.slug, p.name, p.category,
            COALESCE(
              (SELECT pp.amount_cop FROM public.product_prices pp
               WHERE pp.product_id = p.id AND pp.valid_to IS NULL
               ORDER BY pp.valid_from DESC LIMIT 1),
              0
            ) AS price_cop
     FROM public.products p
     WHERE p.slug = $1`,
    [input.slug]
  );
  if (!existing) {
    return { ok: false, reason: "product_not_found", message: messageFor("product_not_found") };
  }

  const specsHighlight = splitList(input.specsHighlight);
  const forWho = splitList(input.forWho);
  const notForWho = splitList(input.notForWho);

  try {
    await withTransaction(async (query) => {
      await query(
        `UPDATE public.products SET
           name = $2, brand = $3, category = $4, condition = $5,
           usage_profile = $6, certainty = $7, certainty_profile = $8,
           verdict = $9, variant = $10, for_who = $11, not_for_who = $12,
           specs_highlight = $13, sku = $14, cost_cop = $15,
           supplier_orderable = $16, updated_at = now()
         WHERE id = $1`,
        [
          existing.id,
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
          input.sku?.trim() || null,
          input.costCop,
          input.supplierOrderable !== false,
        ]
      );

      if (input.priceCop !== existing.price_cop) {
        await query(
          `UPDATE public.product_prices
           SET valid_to = now(), updated_at = now()
           WHERE product_id = $1 AND valid_to IS NULL`,
          [existing.id]
        );
        await query(
          `INSERT INTO public.product_prices (product_id, amount_cop)
           VALUES ($1, $2)`,
          [existing.id, input.priceCop]
        );
      }

      const primary = await query<{ id: string }>(
        `SELECT id FROM public.product_images
         WHERE product_id = $1 AND is_primary = true
         ORDER BY sort_order LIMIT 1`,
        [existing.id]
      );
      if (primary[0]) {
        await query(
          `UPDATE public.product_images SET url = $2, updated_at = now() WHERE id = $1`,
          [primary[0].id, input.image.trim()]
        );
      } else {
        await query(
          `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
           VALUES ($1, $2, 0, true)`,
          [existing.id, input.image.trim()]
        );
      }
    });

    await recordAuditLog({
      actorId,
      action: "catalog.update_product",
      tableName: "products",
      rowId: existing.id,
      before: {
        slug: existing.slug,
        name: existing.name,
        category: existing.category,
        price_cop: existing.price_cop,
      },
      after: {
        slug: input.slug,
        name: input.name.trim(),
        category: input.category,
        price_cop: input.priceCop,
      },
    });

    return {
      ok: true,
      data: {
        slug: input.slug,
        name: input.name.trim(),
        category: input.category,
        priceCop: input.priceCop,
      },
    };
  } catch {
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }
}

/**
 * Extra storefront slides (not the primary packshot).
 * `removeUrls` only deletes non-primary rows.
 */
export async function syncProductGallery(
  slug: string,
  addUrls: readonly string[],
  removeUrls: readonly string[],
  actorId: string
): Promise<CatalogWriteResult<{ added: number; removed: number }>> {
  if (!hasDatabaseEnv()) {
    return { ok: false, reason: "db_unavailable", message: messageFor("db_unavailable") };
  }
  if (addUrls.length === 0 && removeUrls.length === 0) {
    return { ok: true, data: { added: 0, removed: 0 } };
  }

  const existing = await dbQueryOne<{ id: string }>(
    `SELECT id FROM public.products WHERE slug = $1`,
    [slug]
  );
  if (!existing) {
    return { ok: false, reason: "product_not_found", message: messageFor("product_not_found") };
  }

  try {
    const removed = await withTransaction(async (query) => {
      let removedCount = 0;
      if (removeUrls.length > 0) {
        const deleted = await query<{ id: string }>(
          `DELETE FROM public.product_images
           WHERE product_id = $1 AND is_primary = false AND url = ANY($2::text[])
           RETURNING id`,
          [existing.id, [...removeUrls]]
        );
        removedCount = deleted.length;
      }

      if (addUrls.length > 0) {
        const maxSort = await query<{ n: number | string | null }>(
          `SELECT COALESCE(MAX(sort_order), 0) AS n
           FROM public.product_images WHERE product_id = $1`,
          [existing.id]
        );
        let sort = Number(maxSort[0]?.n ?? 0);
        for (const url of addUrls) {
          sort += 1;
          await query(
            `INSERT INTO public.product_images (product_id, url, sort_order, is_primary)
             VALUES ($1, $2, $3, false)`,
            [existing.id, url, sort]
          );
        }
      }

      return removedCount;
    });

    await recordAuditLog({
      actorId,
      action: "catalog.sync_gallery",
      tableName: "product_images",
      rowId: existing.id,
      before: { removed: removeUrls.length },
      after: { added: addUrls.length, removed },
    });

    return { ok: true, data: { added: addUrls.length, removed } };
  } catch {
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }
}

/** Soft-delete: archiva el producto (respeta pedidos / inventory RESTRICT). */
export async function archiveProduct(
  input: ArchiveProductInput,
  actorId: string
): Promise<CatalogWriteResult<{ slug: string; name: string }>> {
  if (!hasDatabaseEnv()) {
    return { ok: false, reason: "db_unavailable", message: messageFor("db_unavailable") };
  }

  const existing = await dbQueryOne<{ id: string; slug: string; name: string; status: string }>(
    `SELECT id, slug, name, status::text AS status FROM public.products WHERE slug = $1`,
    [input.slug]
  );
  if (!existing) {
    return { ok: false, reason: "product_not_found", message: messageFor("product_not_found") };
  }

  try {
    await dbQueryOne(
      `UPDATE public.products
       SET status = 'archived', updated_at = now()
       WHERE id = $1
       RETURNING id`,
      [existing.id]
    );

    await recordAuditLog({
      actorId,
      action: "catalog.archive_product",
      tableName: "products",
      rowId: existing.id,
      before: { status: existing.status },
      after: { status: "archived" },
    });

    return { ok: true, data: { slug: existing.slug, name: existing.name } };
  } catch {
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }
}

export async function deleteCategory(
  input: DeleteCategoryInput,
  actorId: string
): Promise<CatalogWriteResult<{ slug: string }>> {
  if (!hasDatabaseEnv()) {
    return { ok: false, reason: "db_unavailable", message: messageFor("db_unavailable") };
  }

  const existing = await dbQueryOne<{ slug: string; name: string }>(
    `SELECT slug, name FROM public.categories WHERE slug = $1`,
    [input.slug]
  );
  if (!existing) {
    return { ok: false, reason: "category_not_found", message: messageFor("category_not_found") };
  }

  const countRow = await dbQueryOne<{ n: string | number }>(
    `SELECT COUNT(*)::int AS n FROM public.products WHERE category = $1 AND status <> 'archived'`,
    [input.slug]
  );
  if (Number(countRow?.n ?? 0) > 0) {
    return {
      ok: false,
      reason: "category_has_products",
      message: messageFor("category_has_products"),
    };
  }

  try {
    await dbQueryOne(`DELETE FROM public.categories WHERE slug = $1 RETURNING slug`, [
      input.slug,
    ]);

    await recordAuditLog({
      actorId,
      action: "catalog.delete_category",
      tableName: "categories",
      rowId: existing.slug,
      before: { ...existing },
      after: null,
    });

    return { ok: true, data: { slug: existing.slug } };
  } catch {
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }
}
