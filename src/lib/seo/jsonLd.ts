/**
 * JSON-LD builders (schema.org). Google-preferred format for rich results.
 * No invented ratings/reviews; Product offers use real catalog prices in COP.
 */

import type { Product } from "@/data/products";
import type { Category } from "@/types/category";
import { SITE_NAME } from "@/lib/constants";
import { absoluteUrl } from "@/lib/seo/urls";
import {
  BUSINESS_CITY,
  BUSINESS_COUNTRY_NAME,
  BUSINESS_SEO_DESCRIPTION,
  getBusinessIdentity,
} from "@/lib/seo/business";
import { getProductImageCandidates } from "@/lib/productImages";
import { getCategoryName } from "@/lib/categoryUtils";
import {
  SHIPPING_FEES_COP,
  SHIPPING_TRANSIT_DAYS,
} from "@/lib/commerce/shipping";
import { LEGAL_ROUTES } from "@/lib/legalRoutes";

export type JsonLd = Record<string, unknown>;

function graph(nodes: JsonLd[]): JsonLd {
  return {
    "@context": "https://schema.org",
    "@graph": nodes,
  };
}

/** Organization + LocalBusiness + WebSite (storefront shell). */
export function buildStoreJsonLd(
  env: Record<string, string | undefined> = process.env
): JsonLd {
  const biz = getBusinessIdentity(env);
  const orgId = `${biz.url}/#organization`;
  const localId = `${biz.url}/#localbusiness`;
  const websiteId = `${biz.url}/#website`;

  const organization: JsonLd = {
    "@type": "Organization",
    "@id": orgId,
    name: biz.name,
    url: biz.url,
    logo: {
      "@type": "ImageObject",
      url: biz.logo,
    },
    description: biz.description,
    ...(biz.email ? { email: biz.email } : {}),
    telephone: biz.telephone,
    address: biz.address,
    areaServed: biz.areaServed,
  };

  const localBusiness: JsonLd = {
    "@type": ["Store", "ElectronicsStore"],
    "@id": localId,
    name: biz.name,
    url: biz.url,
    image: biz.logo,
    description: biz.description,
    telephone: biz.telephone,
    ...(biz.email ? { email: biz.email } : {}),
    address: biz.address,
    areaServed: biz.areaServed,
    priceRange: "$$",
    currenciesAccepted: "COP",
    paymentAccepted: "Efectivo (contraentrega), Transferencia bancaria",
    parentOrganization: { "@id": orgId },
  };

  const website: JsonLd = {
    "@type": "WebSite",
    "@id": websiteId,
    url: biz.url,
    name: biz.name,
    description: biz.description,
    inLanguage: "es-CO",
    publisher: { "@id": orgId },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${biz.url}/catalog?q={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };

  return graph([organization, localBusiness, website]);
}

export function buildBreadcrumbJsonLd(
  items: { name: string; path: string }[],
  env: Record<string, string | undefined> = process.env
): JsonLd {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: absoluteUrl(item.path, env),
    })),
  };
}

/**
 * Envío declarado a Google: tarifa nacional (la más alta) y el rango de días
 * que cubre ambas zonas. Nunca promete menos de lo que cobra el checkout.
 */
function buildOfferShippingDetails(): JsonLd {
  const [localMin] = SHIPPING_TRANSIT_DAYS.valle_aburra;
  const [, nationalMax] = SHIPPING_TRANSIT_DAYS.national;
  return {
    "@type": "OfferShippingDetails",
    shippingRate: {
      "@type": "MonetaryAmount",
      value: Math.max(SHIPPING_FEES_COP.valle_aburra, SHIPPING_FEES_COP.national),
      currency: "COP",
    },
    shippingDestination: {
      "@type": "DefinedRegion",
      addressCountry: "CO",
    },
    deliveryTime: {
      "@type": "ShippingDeliveryTime",
      handlingTime: {
        "@type": "QuantitativeValue",
        minValue: 0,
        maxValue: 1,
        unitCode: "DAY",
      },
      transitTime: {
        "@type": "QuantitativeValue",
        minValue: localMin,
        maxValue: nationalMax,
        unitCode: "DAY",
      },
    },
  };
}

/** Derecho de retracto en ventas a distancia (Ley 1480 de 2011, art. 47): 5 días hábiles. */
function buildReturnPolicy(env: Record<string, string | undefined>): JsonLd {
  return {
    "@type": "MerchantReturnPolicy",
    applicableCountry: "CO",
    returnPolicyCountry: "CO",
    returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
    merchantReturnDays: 5,
    returnMethod: [
      "https://schema.org/ReturnByMail",
      "https://schema.org/ReturnInStore",
    ],
    returnFees: "https://schema.org/ReturnFeesCustomerResponsibility",
    merchantReturnLink: absoluteUrl(LEGAL_ROUTES.pedidos, env),
  };
}

/** Página de categoría como colección + ItemList de sus productos (carrusel/entendimiento). */
export function buildCategoryCollectionJsonLd(
  category: { slug: string; name: string; description?: string },
  products: Pick<Product, "slug" | "name">[],
  env: Record<string, string | undefined> = process.env
): JsonLd {
  const url = absoluteUrl(`/catalog/${category.slug}`, env);
  const origin = absoluteUrl("/", env);
  const listed = products.slice(0, 48);
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": `${url}#collection`,
    url,
    name: `${category.name} en ${BUSINESS_CITY}`,
    ...(category.description ? { description: category.description } : {}),
    inLanguage: "es-CO",
    isPartOf: { "@id": `${origin}/#website` },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: products.length,
      itemListOrder: "https://schema.org/ItemListUnordered",
      itemListElement: listed.map((product, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: absoluteUrl(`/product/${product.slug}`, env),
        name: product.name,
      })),
    },
  };
}

export function buildProductJsonLd(
  product: Product,
  categories?: Category[],
  env: Record<string, string | undefined> = process.env
): JsonLd {
  const path = `/product/${product.slug}`;
  const url = absoluteUrl(path, env);
  const images = getProductImageCandidates(product).map((src) =>
    src.startsWith("http") ? src : absoluteUrl(src, env)
  );
  const categoryName = getCategoryName(product.category, categories);
  const isRefurbished = product.condition === "refurbished";
  const specs = product.specsHighlight.slice(0, 5).join(". ");
  const description =
    specs ||
    `${product.name} en ${SITE_NAME}. Tecnología en ${BUSINESS_CITY}, ${BUSINESS_COUNTRY_NAME}.`;

  const origin = absoluteUrl("/", env);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${url}#product`,
    url,
    name: product.name,
    description,
    sku: product.sku?.trim() || product.slug,
    brand: {
      "@type": "Brand",
      name: product.brand,
    },
    category: categoryName,
    image: images.length === 1 ? images[0] : images,
    itemCondition: isRefurbished
      ? "https://schema.org/RefurbishedCondition"
      : "https://schema.org/NewCondition",
    offers: {
      "@type": "Offer",
      url,
      priceCurrency: "COP",
      price: product.price,
      availability: "https://schema.org/InStock",
      itemCondition: isRefurbished
        ? "https://schema.org/RefurbishedCondition"
        : "https://schema.org/NewCondition",
      seller: {
        "@type": "Organization",
        "@id": `${origin}/#organization`,
        name: SITE_NAME,
      },
      areaServed: {
        "@type": "Country",
        name: BUSINESS_COUNTRY_NAME,
      },
      acceptedPaymentMethod: [
        "http://purl.org/goodrelations/v1#Cash",
        "http://purl.org/goodrelations/v1#ByBankTransferInAdvance",
      ],
      shippingDetails: buildOfferShippingDetails(),
      hasMerchantReturnPolicy: buildReturnPolicy(env),
    },
  };
}

export function buildContactPageJsonLd(
  env: Record<string, string | undefined> = process.env
): JsonLd {
  const biz = getBusinessIdentity(env);
  return {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: `Contacto | ${SITE_NAME}`,
    url: absoluteUrl("/contacto", env),
    description: `Contactá ${SITE_NAME} en ${BUSINESS_CITY}. WhatsApp, asesoría y envíos en Colombia.`,
    mainEntity: {
      "@type": "ElectronicsStore",
      name: biz.name,
      telephone: biz.telephone,
      address: biz.address,
      url: biz.url,
    },
  };
}

export { BUSINESS_SEO_DESCRIPTION };
