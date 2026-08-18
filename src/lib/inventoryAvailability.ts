import type { Product } from "@/data/products";

export type AvailabilityTone = "stock" | "supplier" | "out";

export interface ProductAvailability {
  tone: AvailabilityTone;
  /** Units physically sellable from bodega. */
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

export function canSellProduct(product: Pick<Product, "onHand" | "supplierOrderable">): boolean {
  return inStockQty(product) > 0 || isSupplierOrderable(product);
}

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
      label: "Disponible",
      detail: "Envío a todo el país.",
    };
  }

  if (supplierOrderable) {
    return {
      tone: "supplier",
      inStock: 0,
      supplierOrderable: true,
      label: "Disponible",
      detail: "Envío a todo el país.",
    };
  }

  return {
    tone: "out",
    inStock: 0,
    supplierOrderable: false,
    label: "Agotado",
    detail: "Sin existencias y sin reposición inmediata.",
  };
}
