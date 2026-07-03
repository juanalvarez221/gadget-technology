"use client";

import { useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageShell } from "@/components/shared/PageShell";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { CompareProductSelector } from "@/components/compare/CompareProductSelector";
import { ProductComparisonTable } from "@/components/compare/ProductComparisonTable";
import { AdvisorVerdictCard } from "@/components/compare/AdvisorVerdictCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { GitCompareArrows } from "lucide-react";
import { products, getProductBySlug } from "@/data/products";

function CompareContent() {
  const searchParams = useSearchParams();
  const initial = searchParams.get("products")?.split(",").filter(Boolean) ?? ["portatil-estudio-lenovo-ideapad-mock", "portatil-gamer-acer-predator-mock"];

  const [selected, setSelected] = useState<string[]>(initial);

  const compareProducts = useMemo(
    () =>
      selected
        .map((slug) => getProductBySlug(slug))
        .filter((p): p is NonNullable<typeof p> => !!p),
    [selected]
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
        <p className="mb-4 text-sm text-muted">Puedes seleccionar hasta 3 del catálogo.</p>
        <CompareProductSelector selected={selected} onChange={setSelected} />
      </div>
      {compareProducts.length >= 2 ? (
        <div className="space-y-6">
          <ProductComparisonTable products={compareProducts} />
          <AdvisorVerdictCard products={compareProducts} />
        </div>
      ) : (
        <EmptyState
          title="Selecciona al menos 2 productos"
          description="Elige productos del listado para ver una comparación detallada."
          icon={<GitCompareArrows className="h-10 w-10" />}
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
