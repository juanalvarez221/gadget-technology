import { Suspense } from "react";
import { redirect } from "next/navigation";
import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { CatalogView } from "@/components/catalog/CatalogView";
import { getCatalogHref, isValidCategorySlug } from "@/lib/catalogRoutes";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import { SITE_NAME } from "@/lib/constants";

interface CatalogPageProps {
  searchParams: Promise<{ category?: string; q?: string; page?: string }>;
}

const CATALOG_DESCRIPTION = `Catálogo completo de ${SITE_NAME}: portátiles, monitores, componentes, periféricos y audio con specs reales y precios en COP.`;

export const metadata: Metadata = {
  title: "Catálogo",
  description: CATALOG_DESCRIPTION,
  alternates: { canonical: "/catalog" },
  openGraph: {
    title: `Catálogo | ${SITE_NAME}`,
    description: CATALOG_DESCRIPTION,
    url: "/catalog",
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
      <Suspense fallback={<CatalogFallback />}>
        <CatalogView initialSearch={q ?? ""} />
      </Suspense>
    </PageShell>
  );
}
