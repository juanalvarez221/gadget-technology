import type { Product } from "@/data/products";
import { stripImageQuery } from "@/lib/productImageUpload";

function clip(value: string, max: number): string {
  const trimmed = value.trim();
  if (trimmed.length <= max) return trimmed;
  return `${trimmed.slice(0, max - 1).trimEnd()}…`;
}

function firstLine(value: string, max: number): string {
  const line = value.split(/\n+/)[0] ?? "";
  return clip(line, max);
}

/**
 * Payload the storefront hydrates on every page via CatalogProvider.
 * Drops copy the grid/cart/filters never read so 1.500 SKUs do not freeze the tab.
 */
export function toStorefrontCatalogProduct(product: Product): Product {
  return {
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    category: product.category,
    condition: product.condition ?? "new",
    price: product.price,
    usageProfile: product.usageProfile,
    certainty: product.certainty,
    certaintyProfile: firstLine(product.certaintyProfile ?? "", 180),
    verdict: firstLine(product.verdict ?? "", 220),
    forWho: [],
    notForWho: [],
    specsHighlight: (product.specsHighlight ?? []).slice(0, 4),
    filterSpecs: product.filterSpecs,
    variant: product.variant,
    image: stripImageQuery(product.image ?? ""),
    sku: product.sku,
    onHand: product.onHand,
    supplierOrderable: product.supplierOrderable,
  };
}
