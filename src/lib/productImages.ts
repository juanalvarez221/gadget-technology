import type { Product } from "@/types/product";
import { isSharedCatalogImage } from "@/lib/catalog/productVisualType";
import { stripImageQuery } from "@/lib/productImageUpload";

/** Todas las URLs de imagen de un producto (principal + galería, sin duplicados). */
export function getProductImageCandidates(
  product: Pick<Product, "image" | "gallery">
): string[] {
  const seen = new Set<string>();
  const list: string[] = [];

  for (const url of [product.image, ...(product.gallery ?? [])]) {
    if (!url) continue;
    const clean = stripImageQuery(url);
    if (!clean || seen.has(clean)) continue;
    seen.add(clean);
    list.push(clean);
  }

  return list;
}

/** Índice de galería → URL (0 = principal). */
export function getProductImageAt(
  product: Pick<Product, "image" | "gallery">,
  index = 0
): string {
  const candidates = getProductImageCandidates(product);
  if (index <= 0) return candidates[0] ?? stripImageQuery(product.image);
  return candidates[index] ?? candidates[0] ?? stripImageQuery(product.image);
}

/** Assets locales en /public/products (optimizables por next/image). */
export function isLocalProductAsset(src: string): boolean {
  return src.startsWith("/products/");
}

/**
 * True when the SKU still needs a real packshot: empty, placeholder, or a
 * shared type/brand stand-in. not a photo of this product.
 */
export function isMissingProductPhoto(url: string | null | undefined): boolean {
  const trimmed = (url ?? "").trim();
  if (!trimmed) return true;
  return isSharedCatalogImage(trimmed);
}
