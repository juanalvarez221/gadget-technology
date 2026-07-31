import { categories as seedCategories } from "@/data/categories";
import type { Category } from "@/types/category";

/**
 * Both helpers accept an optional live `categories` array (from
 * `CatalogProvider` / `getCatalogSnapshot`) and fall back to the static
 * seed when the caller doesn't have one handy (e.g. Inspector copy).
 */
export function getCategoryName(
  slug: string,
  categories: Category[] = seedCategories
): string {
  return categories.find((c) => c.slug === slug)?.name ?? slug;
}

export function getCategoryBySlug(
  slug: string,
  categories: Category[] = seedCategories
): Category | undefined {
  return categories.find((c) => c.slug === slug);
}
