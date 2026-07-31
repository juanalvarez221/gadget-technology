import { categories as seedCategories } from "@/data/categories";
import type { Category } from "@/types/category";

export function isValidCategorySlug(
  slug: string,
  categories: Category[] = seedCategories
): boolean {
  return categories.some((c) => c.slug === slug);
}

export function getCatalogHref(category?: string): string {
  if (!category || category === "all") return "/catalog";
  return `/catalog/${category}`;
}
