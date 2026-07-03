import { notFound } from "next/navigation";
import { PageShell } from "@/components/shared/PageShell";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductSummary } from "@/components/product/ProductSummary";
import { ProductSpecs } from "@/components/product/ProductSpecs";
import { ProductUseCases } from "@/components/product/ProductUseCases";
import { ProductAdvisorBox } from "@/components/product/ProductAdvisorBox";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { getProductBySlug, getRelatedProducts, products } from "@/data/products";

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return products.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) return { title: "Producto no encontrado" };
  return {
    title: product.name,
    description: product.description,
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const product = getProductBySlug(slug);
  if (!product) notFound();

  const related = getRelatedProducts(product.id);

  return (
    <PageShell>
      <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-2">
          <ProductGallery product={product} />
          <ProductSummary product={product} />
        </div>
        <div className="mt-12 space-y-8">
          <ProductUseCases product={product} />
          <ProductSpecs product={product} />
          <ProductAdvisorBox />
        </div>
        <RelatedProducts products={related} />
      </div>
    </PageShell>
  );
}
