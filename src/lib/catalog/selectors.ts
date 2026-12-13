import type { Product } from "@/data/products";

/**
 * Pure catalog selectors. safe to import from client and server code
 * (no `server-only` guard). Keep DB/seed access out of this file.
 */
export function selectFeaturedProducts(
  products: Product[],
  limit = 12
): Product[] {
  const recommended = products.filter((p) => p.variant === "recommended");
  const popular = products.filter(
    (p) => p.variant !== "recommended" && p.certainty === "alto"
  );

  const seen = new Set<string>();
  return [...recommended, ...popular]
    .filter((p) => {
      if (seen.has(p.slug)) return false;
      seen.add(p.slug);
      return true;
    })
    .slice(0, limit);
}
