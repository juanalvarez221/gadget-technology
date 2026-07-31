"use client";

import { useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { PageShell } from "@/components/shared/PageShell";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { CompareProductSelector } from "@/components/compare/CompareProductSelector";
import { ProductComparisonTable } from "@/components/compare/ProductComparisonTable";
import { AdvisorVerdictCard } from "@/components/compare/AdvisorVerdictCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Button } from "@/components/ui/button";
import { GitCompareArrows } from "lucide-react";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

function CompareContent() {
  const searchParams = useSearchParams();
  const catalog = useCatalogProducts();
  const initial =
    searchParams.get("products")?.split(",").filter(Boolean) ?? [
      "logitech-c920s-pro",
      "logitech-brio-4k",
    ];

  const [selected, setSelected] = useState<string[]>(initial);

  const compareProducts = useMemo(
    () =>
      selected
        .map((slug) => catalog.find((p) => p.slug === slug))
        .filter((p): p is NonNullable<typeof p> => !!p),
    [selected, catalog]
  );

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <SectionHeader
        badge="Investigación de compra"
        title="Compara antes de decidir."
        description="Compara precio, uso recomendado, ventajas y consideraciones. Gadget te ayuda a entender cuál encaja contigo — no solo cuál cuesta menos."
      />
      <div className="mb-8">
        <h3 className="mb-1 text-sm font-semibold">Elige los productos a comparar</h3>
        <p className="mb-4 text-sm text-muted">Podés seleccionar hasta 3 del catálogo.</p>
        <CompareProductSelector selected={selected} onChange={setSelected} />
      </div>
      {compareProducts.length >= 2 ? (
        <div className="space-y-6">
          <ProductComparisonTable products={compareProducts} />
          <AdvisorVerdictCard products={compareProducts} />
        </div>
      ) : (
        <EmptyState
          title="Gadget necesita al menos 2 equipos para comparar"
          description="Elegí productos del listado o consultanos por WhatsApp."
          icon={<GitCompareArrows className="h-10 w-10" />}
          action={
            <div className="flex flex-col gap-2 sm:flex-row">
              <Button asChild>
                <Link href="/catalog">Ver catálogo</Link>
              </Button>
              <Button variant="outline" asChild>
                <a
                  href={buildWhatsAppUrl({
                    type: "compare-filters",
                    filters: "comparación — menos de 2 productos seleccionados",
                  })}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Pedir comparación por WhatsApp
                </a>
              </Button>
            </div>
          }
        />
      )}
    </div>
  );
}

export default function ComparePage() {
  return (
    <PageShell>
      <Suspense fallback={<div className="p-10 text-center text-muted">Cargando comparador...</div>}>
        <CompareContent />
      </Suspense>
    </PageShell>
  );
}
