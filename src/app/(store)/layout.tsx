import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { LazyChatbot } from "@/components/chatbot/LazyChatbot";
import { CatalogProvider } from "@/components/catalog/CatalogProvider";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";

/** Public storefront shell — never wraps `/auth` or `/dashboard`. */
export default async function StoreLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const { products, categories } = await getCatalogSnapshot();

  return (
    <CatalogProvider products={products} categories={categories}>
      <div className="flex min-h-dvh flex-col">
        <Header />
        <main className="relative z-10 flex-1 pt-[calc(4.75rem+env(safe-area-inset-top,0px))]">
          {children}
        </main>
        <Footer />
        <LazyChatbot />
      </div>
    </CatalogProvider>
  );
}
