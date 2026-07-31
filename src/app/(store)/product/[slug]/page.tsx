import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductSummary } from "@/components/product/ProductSummary";
import { ProductSpecs } from "@/components/product/ProductSpecs";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { ProductEngagementTracker } from "@/components/product/ProductEngagementTracker";
import { getCatalogProductBySlug, getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import { getProductRecommendations } from "@/lib/productRelations";
import { getProductImageAt } from "@/lib/productImages";
import { getCategoryName } from "@/lib/categoryUtils";
import { SITE_NAME } from "@/lib/constants";
import { formatMoney } from "@/lib/formatMoney";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  const { products } = await getCatalogSnapshot();
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getCatalogProductBySlug(slug);
  if (!product) return { title: "Producto no encontrado" };

  const specs = product.specsHighlight.slice(0, 3).join(" · ");
  const description = specs
    ? `${product.name} — ${specs}. ${formatMoney(product.price)} en ${SITE_NAME}.`
    : `${product.name} en ${getCategoryName(product.category)}. ${SITE_NAME}.`;

  const path = `/product/${product.slug}`;

  return {
    title: product.name,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      title: `${product.name} | ${SITE_NAME}`,
      description,
      url: path,
      images: [{ url: getProductImageAt(product), alt: product.name }],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, { products: catalog }] = await Promise.all([
    getCatalogProductBySlug(slug),
    getCatalogSnapshot(),
  ]);
  if (!product) notFound();

  const recommendations = getProductRecommendations(product.slug, { catalog });

  return (
    <PageShell>
      <ProductEngagementTracker productSlug={product.slug} />
      {/* Primera impresión: solo el producto */}
      <div className="mx-auto max-w-7xl px-4 pb-4 pt-8 sm:px-6 sm:pt-10 lg:px-8 lg:pt-12">
        <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.95fr)] lg:items-start lg:gap-12 xl:gap-16">
          <ProductGallery product={product} />
          <ProductSummary product={product} />
        </div>

        <ProductSpecs product={product} />
      </div>

      {/* Complementarios a ancho completo, debajo de la vista principal */}
      <RelatedProducts recommendations={recommendations} />
    </PageShell>
  );
}
