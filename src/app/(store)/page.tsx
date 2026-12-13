import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { HeroSection } from "@/components/home/HeroSection";
import { CategoryGrid } from "@/components/home/CategoryGrid";
import { BestSellers } from "@/components/home/BestSellers";
import { SocialProof } from "@/components/home/SocialProof";
import { GadgetAdvisor } from "@/components/home/GadgetAdvisor";
import { HomeSnapScroll } from "@/components/home/HomeSnapScroll";
import { JsonLd } from "@/components/seo/JsonLd";
import { BUSINESS_SEO_DESCRIPTION, BUSINESS_SEO_TITLE, DEFAULT_OG_IMAGE } from "@/lib/seo";
import { buildBreadcrumbJsonLd } from "@/lib/seo/jsonLd";

const HOME_TITLE = BUSINESS_SEO_TITLE;

export const metadata: Metadata = {
  title: { absolute: BUSINESS_SEO_TITLE },
  description: BUSINESS_SEO_DESCRIPTION,
  alternates: { canonical: "/" },
  openGraph: {
    title: HOME_TITLE,
    description: BUSINESS_SEO_DESCRIPTION,
    url: "/",
    type: "website",
    locale: "es_CO",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: HOME_TITLE,
    description: BUSINESS_SEO_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
};

export default function HomePage() {
  return (
    <PageShell withBackground={false}>
      <JsonLd
        id="home-breadcrumb-jsonld"
        data={buildBreadcrumbJsonLd([{ name: "Inicio", path: "/" }])}
      />
      <HomeSnapScroll />
      <HeroSection />
      <CategoryGrid />
      <BestSellers />
      <SocialProof />
      <GadgetAdvisor />
    </PageShell>
  );
}
