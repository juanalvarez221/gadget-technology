import type { Product } from "@/types/product";

/** Todas las URLs de imagen de un producto (principal + galería, sin duplicados). */
export function getProductImageCandidates(
  product: Pick<Product, "image" | "gallery">
): string[] {
  const seen = new Set<string>();
  const list: string[] = [];

  for (const url of [product.image, ...(product.gallery ?? [])]) {
    if (!url || seen.has(url)) continue;
    seen.add(url);
    list.push(url);
  }

  return list;
}

/** Índice de galería → URL (0 = principal). */
export function getProductImageAt(
  product: Pick<Product, "image" | "gallery">,
  index = 0
): string {
  const candidates = getProductImageCandidates(product);
  if (index <= 0) return candidates[0] ?? product.image;
  return candidates[index] ?? candidates[0] ?? product.image;
}

/** Assets locales en /public/products (optimizables por next/image). */
export function isLocalProductAsset(src: string): boolean {
  return src.startsWith("/products/");
}
