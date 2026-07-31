import { getCatalogProvider } from "@/lib/env.server";
import type { CatalogRepository } from "@/lib/catalog/CatalogRepository";
import { SeedCatalogRepository } from "@/lib/catalog/SeedCatalogRepository";
import { SupabaseCatalogRepository } from "@/lib/catalog/SupabaseCatalogRepository";

let cached: CatalogRepository | null = null;

/**
 * Factory. Default provider is `seed` until Supabase parity is proven.
 * Import only from server components / route handlers / scripts.
 */
export function getCatalogRepository(): CatalogRepository {
  if (cached) return cached;
  const provider = getCatalogProvider();
  cached =
    provider === "supabase"
      ? new SupabaseCatalogRepository()
      : new SeedCatalogRepository();
  return cached;
}

export function resetCatalogRepositoryCache() {
  cached = null;
}

export type {
  CatalogRepository,
  CatalogPolicy,
  CatalogRelation,
} from "@/lib/catalog/CatalogRepository";
export { SeedCatalogRepository } from "@/lib/catalog/SeedCatalogRepository";
export { SupabaseCatalogRepository } from "@/lib/catalog/SupabaseCatalogRepository";
