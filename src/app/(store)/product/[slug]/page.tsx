import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { ProductGallery } from "@/components/product/ProductGallery";
import { ProductSummary } from "@/components/product/ProductSummary";
import { ProductSpecs } from "@/components/product/ProductSpecs";
import { RelatedProducts } from "@/components/product/RelatedProducts";
import { ProductEngagementTracker } from "@/components/product/ProductEngagementTracker";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCatalogProductBySlug, getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import { getProductRecommendations } from "@/lib/productRelations";
import { getProductImageAt } from "@/lib/productImages";
import { getCategoryName } from "@/lib/categoryUtils";
import { storefrontCategoryForProduct } from "@/lib/catalog/productKind";
import { SITE_NAME } from "@/lib/constants";
import { formatMoney } from "@/lib/formatMoney";
import { BUSINESS_CITY, BUSINESS_COUNTRY_NAME } from "@/lib/seo";
import { buildBreadcrumbJsonLd, buildProductJsonLd } from "@/lib/seo/jsonLd";

/** Meta descripción ~160 caracteres, cortada en un límite de palabra. */
function clampDescription(text: string, max = 165): string {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  return `${cut.slice(0, cut.lastIndexOf(" "))}…`;
}

interface ProductPageProps {
  params: Promise<{ slug: string }>;
}

export async function generateStaticParams() {
  // En build Docker no hay Postgres; en runtime el layout es force-dynamic.
  try {
    const { products } = await getCatalogSnapshot();
    return products.map((p) => ({ slug: p.slug }));
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;
  const product = await getCatalogProductBySlug(slug);
  if (!product) return { title: "Producto no encontrado" };

  const specs = product.specsHighlight.slice(0, 3).join(" · ");
  const conditionLabel =
    product.condition === "refurbished" ? "Reacondicionado · " : "";
  // Lo que decide el clic en Google va primero: specs, precio, envío y pago.
  const description = clampDescription(
    specs
      ? `${conditionLabel}${product.name}: ${specs}. ${formatMoney(product.price)} con garantía en ${BUSINESS_CITY}. Envío a toda ${BUSINESS_COUNTRY_NAME} y contraentrega en el Valle de Aburrá.`
      : `${conditionLabel}${product.name} en ${getCategoryName(product.category)}: ${formatMoney(product.price)} con garantía en ${SITE_NAME}, ${BUSINESS_CITY}. Envío a toda ${BUSINESS_COUNTRY_NAME}.`
  );

  const path = `/product/${product.slug}`;

  return {
    // Nombres largos ya llenan el título; el sufijo solo suma en los cortos.
    title:
      product.name.length <= 40
        ? `${product.name} | Precio en ${BUSINESS_COUNTRY_NAME}`
        : product.name,
    description,
    other: {
      "product:price:amount": String(product.price),
      "product:price:currency": "COP",
      "product:availability": "in stock",
      "product:condition": product.condition === "refurbished" ? "refurbished" : "new",
      "product:brand": product.brand,
    },
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      title: `${product.name} | ${SITE_NAME}`,
      description,
      url: path,
      locale: "es_CO",
      images: [{ url: getProductImageAt(product), alt: product.name }],
    },
    twitter: {
      card: "summary_large_image",
      title: `${product.name} | ${SITE_NAME}`,
      description,
      images: [getProductImageAt(product)],
    },
  };
}

export default async function ProductPage({ params }: ProductPageProps) {
  const { slug } = await params;
  const [product, { products: catalog, categories }] = await Promise.all([
    getCatalogProductBySlug(slug),
    getCatalogSnapshot(),
  ]);
  if (!product) notFound();

  const recommendations = getProductRecommendations(product.slug, { catalog });
  const storefrontCategory = storefrontCategoryForProduct(product);
  const categoryName = getCategoryName(storefrontCategory, categories);

  return (
    <PageShell>
      <JsonLd
        id="product-jsonld"
        data={buildProductJsonLd(product, categories)}
      />
      <JsonLd
        id="product-breadcrumb-jsonld"
        data={buildBreadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Catálogo", path: "/catalog" },
          { name: categoryName, path: `/catalog/${storefrontCategory}` },
          { name: product.name, path: `/product/${product.slug}` },
        ])}
      />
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
