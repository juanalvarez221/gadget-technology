"use client";

import {
  createContext,
  useContext,
  useMemo,
  type ReactNode,
} from "react";
import type { Product } from "@/data/products";
import type { Category } from "@/types/category";
import { resolveStorefrontCategories } from "@/lib/catalog/storefrontCategories";

export interface CatalogData {
  products: Product[];
  categories: Category[];
}

const CatalogContext = createContext<CatalogData | null>(null);

export function CatalogProvider({
  products,
  categories,
  children,
}: CatalogData & { children: ReactNode }) {
  const value = useMemo(
    () => ({
      products,
      // Empty prod DB must still expose full taxonomy (mosaic, nav, tabs).
      categories: resolveStorefrontCategories(categories),
    }),
    [products, categories]
  );
  return (
    <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>
  );
}

export function useCatalog(): CatalogData {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error("useCatalog must be used within CatalogProvider");
  }
  return ctx;
}

export function useCatalogProducts(): Product[] {
  return useCatalog().products;
}

export function useCatalogCategories(): Category[] {
  return useCatalog().categories;
}

export function useProductBySlug(slug: string): Product | undefined {
  return useCatalog().products.find((p) => p.slug === slug);
}
