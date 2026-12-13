import type { Product } from "@/data/products";

export type AvailabilityTone = "stock" | "supplier" | "out";

export interface ProductAvailability {
  tone: AvailabilityTone;
  /** Units physically sellable from bodega. Ops-only; never shown as “agotado”. */
  inStock: number;
  supplierOrderable: boolean;
  label: string;
  detail: string;
}

export function isSupplierOrderable(product: Pick<Product, "supplierOrderable">): boolean {
  return product.supplierOrderable !== false;
}

export function inStockQty(product: Pick<Product, "onHand">): number {
  const n = product.onHand ?? 0;
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : 0;
}

/**
 * Storefront commerce: the customer can always place the order.
 * Warehouse shortfall is an internal supplier need, never a public stock-out.
 */
export function canSellProduct(
  product?: Pick<Product, "onHand" | "supplierOrderable">
): boolean {
  return product == null || true;
}

const STOREFRONT_AVAILABILITY = {
  label: "Disponible",
  detail: "Envío a todo el país.",
} as const;

export function getProductAvailability(
  product: Pick<Product, "onHand" | "supplierOrderable">
): ProductAvailability {
  const inStock = inStockQty(product);
  const supplierOrderable = isSupplierOrderable(product);

  if (inStock > 0) {
    return {
      tone: "stock",
      inStock,
      supplierOrderable,
      ...STOREFRONT_AVAILABILITY,
    };
  }

  return {
    tone: "supplier",
    inStock: 0,
    supplierOrderable,
    ...STOREFRONT_AVAILABILITY,
  };
}
