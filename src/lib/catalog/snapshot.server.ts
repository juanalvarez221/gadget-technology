import "server-only";
import { cache } from "react";
import { getCatalogRepository } from "@/lib/catalog";
import type { Product } from "@/data/products";
import type { Category } from "@/types/category";
import type { CatalogRelation } from "@/lib/catalog/CatalogRepository";
import { selectFeaturedProducts } from "@/lib/catalog/selectors";
import { filterPublicCatalog } from "@/lib/catalog/commercePolicy";
import { resolveStorefrontCategories } from "@/lib/catalog/storefrontCategories";

export interface CatalogSnapshot {
  products: Product[];
  categories: Category[];
}

const SNAPSHOT_TTL_MS = 30_000;

let memorySnapshot: { at: number; value: CatalogSnapshot } | null = null;

async function loadCatalogSnapshot(): Promise<CatalogSnapshot> {
  const now = Date.now();
  if (memorySnapshot && now - memorySnapshot.at < SNAPSHOT_TTL_MS) {
    return memorySnapshot.value;
  }
  const repo = getCatalogRepository();
  const [products, dbCategories] = await Promise.all([
    repo.listProducts(),
    repo.listCategories(),
  ]);
  const value = {
    products: filterPublicCatalog(products),
    categories: resolveStorefrontCategories(dbCategories),
  };
  memorySnapshot = { at: now, value };
  return value;
}

/** Drop cross-request cache after admin catalog writes. */
export function invalidateCatalogSnapshotCache() {
  memorySnapshot = null;
}

/** Request-memoized + short cross-request TTL for storefront reads. */
export const getCatalogSnapshot = cache(async (): Promise<CatalogSnapshot> => {
  return loadCatalogSnapshot();
});

export const getCatalogProductBySlug = cache(
  async (slug: string): Promise<Product | null> => {
    const { products } = await getCatalogSnapshot();
    return products.find((p) => p.slug === slug) ?? null;
  }
);

export const getCatalogCategoryBySlug = cache(
  async (slug: string): Promise<Category | null> => {
    const { categories } = await getCatalogSnapshot();
    return categories.find((c) => c.slug === slug) ?? null;
  }
);

export async function getCatalogRelations(
  slug: string
): Promise<CatalogRelation[]> {
  return getCatalogRepository().getRelations(slug);
}

export const featuredCarouselProducts = selectFeaturedProducts;
