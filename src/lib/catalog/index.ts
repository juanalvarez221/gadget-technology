import { getCatalogProvider } from "@/lib/env.server";
import type { CatalogRepository } from "@/lib/catalog/CatalogRepository";
import { SeedCatalogRepository } from "@/lib/catalog/SeedCatalogRepository";
import { PostgresCatalogRepository } from "@/lib/catalog/PostgresCatalogRepository";

let cached: CatalogRepository | null = null;

/**
 * Factory. Prefer `CATALOG_PROVIDER=postgres` in production/dev with Docker.
 * Import only from server components / route handlers / scripts.
 */
export function getCatalogRepository(): CatalogRepository {
  if (cached) return cached;
  const provider = getCatalogProvider();
  cached =
    provider === "postgres"
      ? new PostgresCatalogRepository()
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
export { PostgresCatalogRepository } from "@/lib/catalog/PostgresCatalogRepository";
