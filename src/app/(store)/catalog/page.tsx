import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { CatalogView } from "@/components/catalog/CatalogView";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCatalogHref, isValidCategorySlug } from "@/lib/catalogRoutes";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import { SITE_NAME } from "@/lib/constants";
import { BUSINESS_CITY, BUSINESS_COUNTRY_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { buildBreadcrumbJsonLd } from "@/lib/seo/jsonLd";

interface CatalogPageProps {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>;
}

const CATALOG_DESCRIPTION =
  `Portátiles, tablets, monitores, componentes y periféricos nuevos en ${BUSINESS_CITY}. ` +
  `Precios en COP, fichas técnicas reales, envíos a toda ${BUSINESS_COUNTRY_NAME} y contraentrega en el Valle de Aburrá.`;

export const metadata: Metadata = {
  title: `Tecnología en ${BUSINESS_CITY}: catálogo y precios`,
  description: CATALOG_DESCRIPTION,
  alternates: { canonical: "/catalog" },
  openGraph: {
    title: `Catálogo | ${SITE_NAME}`,
    description: CATALOG_DESCRIPTION,
    url: "/catalog",
    locale: "es_CO",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `Catálogo | ${SITE_NAME}`,
    description: CATALOG_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
};

function CatalogFallback() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-16 font-mono text-sm text-gt-text-muted">
      Cargando catálogo…
    </div>
  );
}

export default async function CatalogPage({ searchParams }: CatalogPageProps) {
  const { category, q } = await searchParams;

  if (category) {
    const { categories } = await getCatalogSnapshot();
    if (isValidCategorySlug(category, categories)) {
      const href = getCatalogHref(category);
      redirect(q ? `${href}?q=${encodeURIComponent(q)}` : href);
    }
  }

  return (
    <PageShell>
      <JsonLd
        id="catalog-breadcrumb-jsonld"
        data={buildBreadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Catálogo", path: "/catalog" },
        ])}
      />
      <Suspense fallback={<CatalogFallback />}>
        <CatalogView initialSearch={q ?? ""} />
      </Suspense>
    </PageShell>
  );
}
