"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { CatalogHeader } from "@/components/catalog/CatalogHeader";
import { CategoryTabs } from "@/components/catalog/CategoryTabs";
import { ProductFilters, type FilterState } from "@/components/catalog/ProductFilters";
import { ProductGrid } from "@/components/catalog/ProductGrid";
import { ProductQuickView } from "@/components/catalog/ProductQuickView";
import { CatalogPagination } from "@/components/catalog/CatalogPagination";
import {
  buildFilterSummary,
  createDefaultFilters,
  filterProducts,
  sanitizeFilters,
} from "@/lib/catalogFilters";
import { getCategoryExperience } from "@/lib/categoryExperiences";
import { paginateProducts, parsePageParam } from "@/lib/catalogPagination";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import type { Product } from "@/types/product";

interface CatalogViewProps {
  initialCategory?: string;
  initialSearch?: string;
}

export function CatalogView({ initialCategory = "all", initialSearch = "" }: CatalogViewProps) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const catalog = useCatalogProducts();
  const gridAnchorRef = useRef<HTMLDivElement>(null);

  const [filters, setFilters] = useState<FilterState>(() =>
    createDefaultFilters(initialCategory, initialSearch)
  );
  const [page, setPage] = useState(() => parsePageParam(searchParams.get("page")));
  const [quickView, setQuickView] = useState<Product | null>(null);

  const pageParam = searchParams.get("page");

  useEffect(() => {
    // Sync filters from URL/route props. deuda: reescribir sin setState en effect (fase UX)
    // eslint-disable-next-line react-hooks/set-state-in-effect -- characterization: URL → state sync
    setFilters((prev) =>
      sanitizeFilters(
        {
          ...prev,
          category: initialCategory,
          search: initialSearch || prev.search,
        },
        initialCategory,
        catalog
      )
    );
  }, [initialCategory, initialSearch, catalog]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- characterization: URL page sync
    setPage(parsePageParam(pageParam));
  }, [pageParam]);

  const experience = getCategoryExperience(filters.category);
  const filtered = useMemo(
    () => filterProducts(filters, catalog),
    [filters, catalog]
  );
  const filterSummary = useMemo(() => buildFilterSummary(filters), [filters]);
  const isCategoryPage = filters.category !== "all";

  const pagination = useMemo(
    () => paginateProducts(filtered, page),
    [filtered, page]
  );

  useEffect(() => {
    if (page !== pagination.currentPage) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- clamp page to valid range
      setPage(pagination.currentPage);
      syncPageToUrl(pagination.currentPage);
    }
    // syncPageToUrl es estable vía router/pathname; evitamos deps amplias
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, pagination.currentPage]);

  function syncPageToUrl(nextPage: number) {
    const params = new URLSearchParams(searchParams.toString());
    if (nextPage <= 1) params.delete("page");
    else params.set("page", String(nextPage));
    const qs = params.toString();
    router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false });
  }

  function handleFiltersChange(next: FilterState) {
    setFilters(sanitizeFilters(next, next.category, catalog));
    setPage(1);
    syncPageToUrl(1);
  }

  function handlePageChange(nextPage: number) {
    setPage(nextPage);
    syncPageToUrl(nextPage);
    gridAnchorRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return (
    <>
      {isCategoryPage && <CatalogHeader category={filters.category} />}

      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 sm:py-10 lg:px-8">
        {!isCategoryPage && <CatalogHeader category="all" />}

        <div className="mb-5 sm:mb-6">
          <CategoryTabs active={filters.category} search={filters.search} />
        </div>

        <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)] lg:gap-8">
          <ProductFilters
            filters={filters}
            onChange={handleFiltersChange}
            className="h-fit lg:sticky lg:top-24 lg:self-start"
          />

          <div ref={gridAnchorRef} className="min-w-0 scroll-mt-28">
            <div className="mb-5 flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:justify-between sm:gap-2">
              <p className="type-kicker text-gt-text-muted">
                {experience.resultLabel}
              </p>
              {filterSummary !== "sin filtros activos" && (
                <p className="w-full text-left text-xs text-gt-text-secondary sm:max-w-md sm:text-right">
                  {filterSummary}
                </p>
              )}
            </div>

            <ProductGrid
              products={pagination.items}
              onQuickView={setQuickView}
              filterSummary={filterSummary}
              category={filters.category}
              emptyTitle={
                catalog.length === 0
                  ? "Inventario en camino"
                  : undefined
              }
              emptyLead={
                catalog.length === 0
                  ? "Las categorías ya están listas. El stock real lo cargamos desde la tienda. escribinos si necesitás algo ya."
                  : undefined
              }
            />

            <CatalogPagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              onPageChange={handlePageChange}
            />
          </div>
        </div>
      </div>

      <ProductQuickView
        product={quickView}
        open={!!quickView}
        onClose={() => setQuickView(null)}
      />
    </>
  );
}
