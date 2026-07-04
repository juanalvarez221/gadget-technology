"use client";

import { useMemo, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { PageShell } from "@/components/shared/PageShell";
import { CatalogHeader } from "@/components/catalog/CatalogHeader";
import { CategoryTabs } from "@/components/catalog/CategoryTabs";
import { ProductFilters, type FilterState } from "@/components/catalog/ProductFilters";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { ProductQuickView } from "@/components/catalog/ProductQuickView";
import { products } from "@/data/products";
import type { Product } from "@/types/product";

function CatalogContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") ?? "all";

  const [filters, setFilters] = useState<FilterState>({
    category: initialCategory,
    brand: "",
    use: "",
    budgetMax: 0,
    search: "",
  });
  const [quickView, setQuickView] = useState<Product | null>(null);

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (filters.category !== "all" && p.category !== filters.category) return false;
      if (filters.brand && p.brand !== filters.brand) return false;
      if (
        filters.use &&
        ![
          p.certaintyProfile,
          p.verdict,
          ...p.forWho,
          ...p.notForWho,
          ...p.specsHighlight,
        ]
          .join(" ")
          .toLowerCase()
          .includes(filters.use.toLowerCase())
      )
        return false;
      if (filters.budgetMax > 0 && p.price > filters.budgetMax) return false;
      if (filters.search) {
        const q = filters.search.toLowerCase();
        if (
          !p.name.toLowerCase().includes(q) &&
          !p.brand.toLowerCase().includes(q) &&
          !p.category.toLowerCase().includes(q) &&
          !p.certaintyProfile.toLowerCase().includes(q)
        )
          return false;
      }
      return true;
    });
  }, [filters]);

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    if (filters.category !== "all") parts.push(`categoría: ${filters.category}`);
    if (filters.brand) parts.push(`marca: ${filters.brand}`);
    if (filters.use) parts.push(`uso: ${filters.use}`);
    if (filters.budgetMax > 0) parts.push(`presupuesto máx: ${filters.budgetMax}`);
    if (filters.search) parts.push(`búsqueda: ${filters.search}`);
    return parts.length > 0 ? parts.join(", ") : "sin filtros activos";
  }, [filters]);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <CatalogHeader />
      <div className="mb-6">
        <CategoryTabs
          active={filters.category}
          onChange={(slug) => setFilters({ ...filters, category: slug })}
        />
      </div>
      <div className="grid gap-8 lg:grid-cols-[260px_1fr]">
        <ProductFilters filters={filters} onChange={setFilters} className="h-fit lg:sticky lg:top-24" />
        <div>
          <p className="mb-5 text-sm text-muted">
            {filtered.length === 1
              ? "1 producto coincide con tu búsqueda"
              : `${filtered.length} productos coinciden con tu búsqueda`}
          </p>
          <ProductGrid
            products={filtered}
            onQuickView={setQuickView}
            filterSummary={filterSummary}
          />
        </div>
      </div>
      <ProductQuickView
        product={quickView}
        open={!!quickView}
        onClose={() => setQuickView(null)}
      />
    </div>
  );
}

export default function CatalogPage() {
  return (
    <PageShell>
      <Suspense fallback={<div className="p-10 text-center text-muted">Cargando catálogo...</div>}>
        <CatalogContent />
      </Suspense>
    </PageShell>
  );
}
