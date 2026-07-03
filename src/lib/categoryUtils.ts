import { categories } from "@/data/categories";

const categoryMap = Object.fromEntries(categories.map((c) => [c.slug, c.name]));

export function getCategoryName(slug: string): string {
  return categoryMap[slug] ?? slug;
}
