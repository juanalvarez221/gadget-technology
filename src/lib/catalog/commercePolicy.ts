import type { Product } from "@/data/products";

/**
 * Política comercial temporal: solo equipos nuevos en vitrina y en el Inspector.
 * El enum `refurbished` y el admin siguen existiendo por si se reactiva después.
 */
export const SELL_REFURBISHED = false;

const REFURBISHED_REQUEST =
  /\b(reacondicionad\w*|refurbished|seminuev\w*|segunda\s+mano|de\s+segunda|2da|2\s*ª|equipo\s+usado|port[aá]til(?:es)?\s+usad\w*|laptop\s+usad\w*|pc\s+usado|monitor(?:es)?\s+usad\w*|computador(?:a|es)?\s+(?:de\s+)?segunda|computador(?:a|es)?\s+usad\w*|notebook\s+usad\w*)\b/i;

/** Pedido explícito de 2da / reacondicionado / usado. */
export function wantsRefurbishedEquipment(text: string): boolean {
  return REFURBISHED_REQUEST.test(text.trim());
}

export function isPubliclySellable(
  product: Pick<Product, "condition">
): boolean {
  if (!SELL_REFURBISHED && product.condition === "refurbished") {
    return false;
  }
  return true;
}

export function filterPublicCatalog<T extends Pick<Product, "condition">>(
  products: T[]
): T[] {
  if (SELL_REFURBISHED) return products;
  return products.filter(isPubliclySellable);
}
