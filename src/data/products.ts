// Catálogo de Gadget Technology. fuente: scripts/db/catalog-seed.json
// Regenerar: npx tsx scripts/db/build-catalog-from-xlsx.ts "<excel>"

import type { ProductFilterSpecs } from "@/types/filterSpecs";
import { belongsInStorefrontCategory } from "@/lib/catalog/productKind";
import catalogSeed from "../../scripts/db/catalog-seed.json";

export type Certainty = "alto" | "medio" | "condicionado";

/** Perfil de uso. campo de producción (CMS/admin), no se infiere del nombre */
export type UsageProfile = "gaming" | "office" | "creator" | "business" | "general";

/** Condición comercial del equipo */
export type ProductCondition = "new" | "refurbished";

/** Relación curada entre productos. prioritaria frente a scoring heurístico */
export interface ProductRelationRef {
  slug: string;
  reason: string;
}

export interface Product {
  slug: string;
  name: string;
  brand: string;
  /**
   * Slug de categoría. `string` para soportar categorías dinámicas (Postgres/CMS).
   * Ejemplos: portatiles, tablets, monitores, componentes, webcams, audio, mouses, impresion.
   * Reacondicionado NO es categoría: usar `condition: "refurbished"`.
   */
  category: string;
  /** new = nuevo; refurbished = 2da / reacondicionado. */
  condition?: ProductCondition;
  price: number; // COP
  usageProfile: UsageProfile;
  certainty: Certainty;
  certaintyProfile: string;
  verdict: string;
  forWho: string[];
  notForWho: string[];
  /** Relación legacy 1:1; preferí `compatibleWith` para producción */
  combo?: { slug: string; note: string };
  /** Pares curados (admin/CMS). Fuente de verdad de “van bien con” */
  compatibleWith?: ProductRelationRef[];
  specsHighlight: string[];
  filterSpecs: ProductFilterSpecs;
  variant: "standard" | "recommended" | "anchor";
  /** SKU / código de inventario (Eleventa). */
  sku?: string | null;
  /**
   * Unidades en bodega (espejo de inventory_levels).
   * 0 no significa “no se vende” si `supplierOrderable`.
   */
  onHand?: number;
  /**
   * Si es true (default), se vende aunque bodega esté en 0: se pide al proveedor.
   */
  supplierOrderable?: boolean;
  /** Packshot / foto real (fondo blanco o claro) */
  image: string;
  /** Ángulos adicionales */
  gallery?: string[];
}

type SeedProduct = (typeof catalogSeed.products)[number];

function mapSeedProduct(row: SeedProduct): Product {
  return {
    slug: row.slug,
    name: row.name,
    brand: row.brand,
    category: row.category,
    condition: row.condition === "refurbished" ? "refurbished" : "new",
    price: row.price,
    usageProfile: row.usageProfile as UsageProfile,
    certainty: row.certainty as Certainty,
    certaintyProfile: row.certaintyProfile,
    verdict: row.verdict,
    variant: row.variant as Product["variant"],
    forWho: row.forWho ?? [],
    notForWho: row.notForWho ?? [],
    specsHighlight: row.specsHighlight ?? [],
    filterSpecs: (row.filterSpecs ?? {}) as ProductFilterSpecs,
    image: row.image,
    sku: "sku" in row ? (row.sku as string | null) : null,
    onHand: "onHand" in row ? Number(row.onHand ?? 0) : 0,
    supplierOrderable: "supplierOrderable" in row ? Boolean(row.supplierOrderable) : true,
  };
}

export const products: Product[] = catalogSeed.products.map(mapSeedProduct);

export const getProductBySlug = (slug: string) =>
  products.find((p) => p.slug === slug);

export const getCatalogCount = () => products.length;

export const getProductsByCategory = (category: string) =>
  products.filter((p) => belongsInStorefrontCategory(p, category));

export const getRecommendedByGadget = (limit = 4) =>
  products.filter((p) => p.variant === "recommended").slice(0, limit);

/** Destacados para carrusel: recomendados + alta demanda (certeza alta) */
export const getFeaturedCarouselProducts = () => {
  const recommended = products.filter((p) => p.variant === "recommended");
  const popular = products.filter(
    (p) => p.variant !== "recommended" && p.certainty === "alto"
  );

  const seen = new Set<string>();
  return [...recommended, ...popular].filter((p) => {
    if (seen.has(p.slug)) return false;
    seen.add(p.slug);
    return true;
  });
};

export const searchProducts = (query: string) => {
  const q = query.toLowerCase();
  return products.filter(
    (p) =>
      p.name.toLowerCase().includes(q) ||
      p.brand.toLowerCase().includes(q) ||
      p.category.toLowerCase().includes(q) ||
      p.certaintyProfile.toLowerCase().includes(q)
  );
};
