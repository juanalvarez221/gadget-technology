"use client";

import type { Product } from "@/types/product";
import { ProductCard } from "./ProductCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { getCategoryExperience, type GridPattern } from "@/lib/categoryExperiences";
import { cn } from "@/lib/cn";

interface ProductGridProps {
  products: Product[];
  onQuickView?: (product: Product) => void;
  filterSummary?: string;
  category?: string;
  emptyTitle?: string;
  emptyLead?: string;
}

const GRID_CLASS: Record<GridPattern, string> = {
  standard: "grid gap-4 sm:grid-cols-2 xl:grid-cols-3",
  wide: "grid gap-4 sm:grid-cols-2 lg:gap-5",
  featured: "grid gap-4 sm:grid-cols-2 lg:gap-5",
  dense: "grid gap-3 sm:grid-cols-2 xl:grid-cols-3",
  stack: "flex flex-col gap-3",
};

export function ProductGrid({
  products,
  onQuickView,
  filterSummary,
  category = "all",
  emptyTitle,
  emptyLead,
}: ProductGridProps) {
  const experience = getCategoryExperience(category);

  if (products.length === 0) {
    return (
      <EmptyState
        title={emptyTitle ?? experience.emptyTitle}
        description={emptyLead ?? experience.emptyLead}
        icon={<Package className="h-10 w-10" />}
        action={
          <Button asChild>
            <a
              href={buildWhatsAppUrl({
                type: "compare-filters",
                filters: filterSummary ?? "sin resultados en catálogo",
              })}
              target="_blank"
              rel="noopener noreferrer"
            >
              Consultar por WhatsApp
            </a>
          </Button>
        }
      />
    );
  }

  return (
    <div className={cn(GRID_CLASS[experience.grid])}>
      {products.map((product, i) => (
        <ProductCard
          key={product.slug}
          product={product}
          onQuickView={onQuickView}
          index={i}
          layout={experience.grid}
          hideCategoryBadge={category !== "all"}
        />
      ))}
    </div>
  );
}
