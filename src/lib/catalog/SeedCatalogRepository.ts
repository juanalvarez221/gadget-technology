import {
  products,
  getProductBySlug,
  getProductsByCategory,
} from "@/data/products";
import { categories } from "@/data/categories";
import { STORE_PROMISES } from "@/lib/constants";
import type {
  CatalogPolicy,
  CatalogRelation,
  CatalogRepository,
} from "@/lib/catalog/CatalogRepository";

export class SeedCatalogRepository implements CatalogRepository {
  async listProducts() {
    return products;
  }

  async getBySlug(slug: string) {
    return getProductBySlug(slug) ?? null;
  }

  async listByCategory(category: string) {
    return getProductsByCategory(category);
  }

  async getRelations(slug: string): Promise<CatalogRelation[]> {
    const product = getProductBySlug(slug);
    if (!product) return [];
    const relations: CatalogRelation[] = [];
    for (const link of product.compatibleWith ?? []) {
      relations.push({
        fromSlug: slug,
        toSlug: link.slug,
        kind: "compatible",
        reason: link.reason,
      });
    }
    if (product.combo) {
      relations.push({
        fromSlug: slug,
        toSlug: product.combo.slug,
        kind: "combo",
        note: product.combo.note,
      });
    }
    return relations;
  }

  async listCategories() {
    return categories;
  }

  async getPolicies(): Promise<CatalogPolicy[]> {
    return [
      { key: "shipping", title: "Envíos", body: STORE_PROMISES.shipping },
      { key: "warranty", title: "Garantía", body: STORE_PROMISES.warranty },
      { key: "payments", title: "Pagos", body: STORE_PROMISES.payments },
      { key: "support", title: "Soporte", body: STORE_PROMISES.support },
    ];
  }
}
