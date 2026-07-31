import type { Product } from "@/data/products";
import type { Category } from "@/types/category";

export interface CatalogPolicy {
  key: string;
  title: string;
  body: string;
}

export interface CatalogRelation {
  fromSlug: string;
  toSlug: string;
  kind: "compatible" | "combo" | "similar";
  reason?: string;
  note?: string;
}

export interface CatalogRepository {
  listProducts(): Promise<Product[]>;
  getBySlug(slug: string): Promise<Product | null>;
  listByCategory(category: string): Promise<Product[]>;
  getRelations(slug: string): Promise<CatalogRelation[]>;
  listCategories(): Promise<Category[]>;
  getPolicies(): Promise<CatalogPolicy[]>;
}
