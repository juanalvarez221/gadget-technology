import "server-only";
import { AsyncLocalStorage } from "node:async_hooks";
import {
  products as seedProducts,
  getProductBySlug as getSeedProductBySlug,
  getProductsByCategory as getSeedProductsByCategory,
  searchProducts as seedSearchProducts,
  type Product,
} from "@/data/products";
import { categories as seedCategories } from "@/data/categories";
import { belongsInStorefrontCategory } from "@/lib/catalog/productKind";
import { filterPublicCatalog } from "@/lib/catalog/commercePolicy";
import type { Category } from "@/types/category";

export interface CatalogRuntimeSnapshot {
  products: Product[];
  categories: Category[];
}

/**
 * Request-scoped catalog snapshot for server-only modules (Inspector engine)
 * that read `products`/`categories` as bare module-level values instead of
 * props. Wrap a request with `catalogAls.run(snapshot, fn)` (see
 * `runInspectorOrchestrator`) so downstream sync code sees the live catalog.
 *
 * Falls back to the static seed when no snapshot is in scope (scripts,
 * unit tests, or `CATALOG_PROVIDER=seed`).
 */
export const catalogAls = new AsyncLocalStorage<CatalogRuntimeSnapshot>();

export function getRuntimeProducts(): Product[] {
  const raw = catalogAls.getStore()?.products ?? seedProducts;
  return filterPublicCatalog(raw);
}

export function getRuntimeCategories(): Category[] {
  return catalogAls.getStore()?.categories ?? seedCategories;
}

export function getRuntimeProductBySlug(slug: string): Product | undefined {
  const store = catalogAls.getStore();
  const product = store
    ? store.products.find((p) => p.slug === slug)
    : getSeedProductBySlug(slug);
  if (!product) return undefined;
  return filterPublicCatalog([product])[0];
}

export function getRuntimeProductsByCategory(category: string): Product[] {
  const store = catalogAls.getStore();
  const pool = store
    ? store.products.filter((p) => belongsInStorefrontCategory(p, category))
    : getSeedProductsByCategory(category);
  return filterPublicCatalog(pool);
}

export function getRuntimeSearchProducts(query: string): Product[] {
  const store = catalogAls.getStore();
  const q = query.toLowerCase();
  const pool = store
    ? store.products.filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.certaintyProfile.toLowerCase().includes(q)
      )
    : seedSearchProducts(query);
  return filterPublicCatalog(pool);
}
