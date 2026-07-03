"use client";

import type { Product } from "@/types/product";
import { ProductCard } from "./ProductCard";
import { EmptyState } from "@/components/shared/EmptyState";
import { Package } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

interface ProductGridProps {
  products: Product[];
  onQuickView?: (product: Product) => void;
}

export function ProductGrid({ products, onQuickView }: ProductGridProps) {
  if (products.length === 0) {
    return (
      <EmptyState
        title="No encontramos productos con esos filtros"
        description="Prueba ajustar categoría, presupuesto o marca. También puedes pedir orientación para encontrar opciones."
        icon={<Package className="h-10 w-10" />}
        action={
          <Button asChild>
            <Link href="/advisor">Asesórate con Gadget</Link>
          </Button>
        }
      />
    );
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
      {products.map((product, i) => (
        <ProductCard key={product.id} product={product} onQuickView={onQuickView} index={i} />
      ))}
    </div>
  );
}
