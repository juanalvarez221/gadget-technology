import { categories as seedCategories } from "@/data/categories";
import type { Category } from "@/types/category";

/**
 * Storefront taxonomy must always render (home mosaic, nav, catalog tabs)
 * even when Postgres has no category rows yet (empty prod before Eleventa).
 */
export function resolveStorefrontCategories(
  dbCategories: Category[]
): Category[] {
  if (dbCategories.length > 0) return dbCategories;
  return seedCategories;
}
