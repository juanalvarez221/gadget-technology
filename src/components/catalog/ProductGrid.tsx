"use client";

import type { Product } from "@/types/product";
import { ProductCard } from "./ProductCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Package } from "lucide-react";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

interface ProductGridProps {
  products: Product[];
  onQuickView?: (product: Product) => void;
  filterSummary?: string;
}

export function ProductGrid({ products, onQuickView, filterSummary }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <EmptyState
        title="Ningún equipo coincide con eso"
        description="Probá otro rango de precio o escribinos por WhatsApp — armamos la búsqueda juntos."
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
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product, i) => (
        <ProductCard key={product.slug} product={product} onQuickView={onQuickView} index={i} />
      ))}
    </div>
  );
}
