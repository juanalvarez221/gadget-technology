import { categories } from "@/data/categories";

const categoryMap = Object.fromEntries(categories.map((c) => [c.slug, c.name]));

export function getCategoryName(slug: string): string {
  return categoryMap[slug] ?? slug;
}

export function getCategoryBySlug(slug: string) {
  return categories.find((c) => c.slug === slug);
}
