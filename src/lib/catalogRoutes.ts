import { categories } from "@/data/categories";

const categorySlugs = new Set(categories.map((c) => c.slug));

export function isValidCategorySlug(slug: string): boolean {
  return categorySlugs.has(slug);
}

export function getCatalogHref(category?: string): string {
  if (!category || category === "all") return "/catalog";
  return `/catalog/${category}`;
}
