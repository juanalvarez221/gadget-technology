import { Suspense } from "react";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { CatalogView } from "@/components/catalog/CatalogView";
import { getCatalogCategoryBySlug } from "@/lib/catalog/snapshot.server";
import { SITE_NAME } from "@/lib/constants";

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

  const description = `${cat.description} Explorá el catálogo de ${cat.name.toLowerCase()} en ${SITE_NAME}.`;
  const path = `/catalog/${cat.slug}`;

  return {
    title: cat.name,
    description,
    alternates: { canonical: path },
    openGraph: {
      title: `${cat.name} | ${SITE_NAME}`,
      description,
      url: path,
      ...(cat.coverImage ? { images: [{ url: cat.coverImage, alt: cat.name }] } : {}),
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

  return (
    <PageShell>
      <Suspense fallback={<CatalogFallback />}>
        <CatalogView initialCategory={category} initialSearch={q ?? ""} />
      </Suspense>
    </PageShell>
  );
}
