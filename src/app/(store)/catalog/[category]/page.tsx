import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { CatalogView } from "@/components/catalog/CatalogView";
import { JsonLd } from "@/components/seo/JsonLd";
import {
  getCatalogCategoryBySlug,
  getCatalogSnapshot,
} from "@/lib/catalog/snapshot.server";
import { storefrontCategoryForProduct } from "@/lib/catalog/productKind";
import { getCategoryRestCover } from "@/lib/categoryCovers";
import { SITE_NAME } from "@/lib/constants";
import { BUSINESS_CITY, BUSINESS_COUNTRY_NAME } from "@/lib/seo";
import {
  buildBreadcrumbJsonLd,
  buildCategoryCollectionJsonLd,
} from "@/lib/seo/jsonLd";

interface CategoryPageProps {
  params: Promise<{ category: string }>;
  searchParams: Promise<{ q?: string; page?: string }>;
}

function CatalogFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-sm text-gt-text-muted">
      Cargando catálogo…
    </div>
  );
}

export async function generateMetadata({ params }: CategoryPageProps): Promise<Metadata> {
  const { category } = await params;
  const cat = await getCatalogCategoryBySlug(category);

  if (!cat) {
    return { title: "Categoría no encontrada" };
  }

  const cover = getCategoryRestCover(cat);
  const description =
    `${cat.description} Comprá ${cat.name.toLowerCase()} nuevos con garantía en ${BUSINESS_CITY}: ` +
    `envíos a toda ${BUSINESS_COUNTRY_NAME} y contraentrega en el Valle de Aburrá.`;
  const path = `/catalog/${cat.slug}`;

  return {
    title: `${cat.name} en ${BUSINESS_CITY} con envío a ${BUSINESS_COUNTRY_NAME}`,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${cat.name} | ${SITE_NAME}`,
      description,
      url: path,
      locale: "es_CO",
      ...(cover ? { images: [{ url: cover, alt: cat.name }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: `${cat.name} | ${SITE_NAME}`,
      description,
      ...(cover ? { images: [cover] } : {}),
    },
  };
}

export default async function CategoryCatalogPage({ params, searchParams }: CategoryPageProps) {
  const { category } = await params;
  const { q } = await searchParams;

  const cat = await getCatalogCategoryBySlug(category);
  if (!cat) {
    notFound();
  }
  const { products } = await getCatalogSnapshot();
  const categoryProducts = products.filter(
    (product) => storefrontCategoryForProduct(product) === cat.slug
  );

  return (
    <PageShell>
      <JsonLd
        id="category-collection-jsonld"
        data={buildCategoryCollectionJsonLd(cat, categoryProducts)}
      />
      <JsonLd
        id="category-breadcrumb-jsonld"
        data={buildBreadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Catálogo", path: "/catalog" },
          { name: cat.name, path: `/catalog/${cat.slug}` },
        ])}
      />
      <Suspense fallback={<CatalogFallback />}>
        <CatalogView initialCategory={category} initialSearch={q ?? ""} />
      </Suspense>
    </PageShell>
  );
}
