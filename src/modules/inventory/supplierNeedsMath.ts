/**
 * Pure split: how many units ship from bodega vs how many ops must source.
 * The web order is always sellable. Shortfall is never hidden from ops.
 */

export function splitFulfillment(input: {
  quantity: number;
  sellable: number;
  /** Kept for callers; storefront never blocks on this flag. */
  supplierOrderable?: boolean;
}): { fromStock: number; fromSupplier: number; sellable: boolean } {
  const qty = Math.max(0, Math.floor(input.quantity));
  const sellable = Math.max(0, Math.floor(input.sellable));
  const fromStock = Math.min(qty, sellable);
  const shortfall = qty - fromStock;

  if (shortfall <= 0) {
    return { fromStock, fromSupplier: 0, sellable: qty > 0 };
  }

  return { fromStock, fromSupplier: shortfall, sellable: true };
}
