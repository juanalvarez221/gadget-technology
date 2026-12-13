import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { SkipToContent } from "@/components/layout/SkipToContent";
import { LazyChatbot } from "@/components/chatbot/LazyChatbot";
import { CatalogProvider } from "@/components/catalog/CatalogProvider";
import { LegalScrollRestore } from "@/components/legal/LegalScrollRestore";
import { CookieConsentBanner } from "@/components/legal/CookieConsentBanner";
import { SiteEngagementTracker } from "@/components/analytics/SiteEngagementTracker";
import { StoreTooltipProvider } from "@/components/ui/StoreTooltipProvider";
import { JsonLd } from "@/components/seo/JsonLd";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import { toStorefrontCatalogProduct } from "@/lib/catalog/storefrontCatalog";
import { buildStoreJsonLd } from "@/lib/seo/jsonLd";

/** Runtime DB (Docker): no prerender con el seed del build. */
export const dynamic = "force-dynamic";

/** Public storefront shell. never wraps `/auth` or `/dashboard`. */
export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { products, categories } = await getCatalogSnapshot();
  const storefrontProducts = products.map(toStorefrontCatalogProduct);

  return (
    <CatalogProvider products={storefrontProducts} categories={categories}>
      <StoreTooltipProvider>
        <JsonLd id="store-jsonld" data={buildStoreJsonLd()} />
        <div className="flex min-h-dvh flex-col">
          <SkipToContent />
          <LegalScrollRestore />
          <Header />
          <main
            id="contenido"
            className="relative z-10 flex-1 pt-[calc(4.75rem+env(safe-area-inset-top,0px))]"
          >
            {children}
          </main>
          <Footer />
          <LazyChatbot />
          <CookieConsentBanner />
          <SiteEngagementTracker />
        </div>
      </StoreTooltipProvider>
    </CatalogProvider>
  );
}
