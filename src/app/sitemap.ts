import type { MetadataRoute } from "next";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import { LEGAL_ROUTES } from "@/lib/legalRoutes";
import { getProductImageCandidates } from "@/lib/productImages";
import { absoluteUrl } from "@/lib/seo";

/** Fecha real de la última revisión de las políticas (no la del deploy). */
const LEGAL_LAST_MODIFIED = new Date("2026-12-09");

function toAbsolute(src: string): string {
  return src.startsWith("http") ? src : absoluteUrl(src);
}

/**
 * Sin `lastModified` en catálogo: Google ignora (y deja de confiar en) fechas
 * que cambian en cada request. Las imágenes ayudan a indexar en Google Imágenes.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { products, categories } = await getCatalogSnapshot();

  const staticEntries: MetadataRoute.Sitemap = [
    { url: absoluteUrl("/"), changeFrequency: "daily", priority: 1 },
    { url: absoluteUrl("/catalog"), changeFrequency: "daily", priority: 0.9 },
    { url: absoluteUrl("/contacto"), changeFrequency: "monthly", priority: 0.8 },
    { url: absoluteUrl("/advisor"), changeFrequency: "monthly", priority: 0.7 },
    { url: absoluteUrl("/compare"), changeFrequency: "monthly", priority: 0.6 },
    {
      url: absoluteUrl(LEGAL_ROUTES.pedidos),
      lastModified: LEGAL_LAST_MODIFIED,
      changeFrequency: "yearly",
      priority: 0.4,
    },
    {
      url: absoluteUrl(LEGAL_ROUTES.datos),
      changeFrequency: "yearly",
      priority: 0.3,
    },
  ];

  const categoryEntries: MetadataRoute.Sitemap = categories.map((category) => ({
    url: absoluteUrl(`/catalog/${category.slug}`),
    changeFrequency: "weekly",
    priority: 0.8,
  }));

  const productEntries: MetadataRoute.Sitemap = products.map((product) => {
    const images = getProductImageCandidates(product).slice(0, 5).map(toAbsolute);
    return {
      url: absoluteUrl(`/product/${product.slug}`),
      changeFrequency: "weekly",
      priority: 0.7,
      ...(images.length > 0 ? { images } : {}),
    };
  });

  return [...staticEntries, ...categoryEntries, ...productEntries];
}
