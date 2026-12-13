"use client";

import Link from "next/link";
import type { Product } from "@/types/product";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { PriceTag } from "@/components/shared/PriceTag";
import { ProductImage } from "@/components/shared/ProductImage";
import { Button } from "@/components/ui/button";
import { GitCompareArrows } from "lucide-react";
import { getProductAvailability } from "@/lib/inventoryAvailability";

interface ProductQuickViewProps {
  product: Product | null;
  open: boolean;
  onClose: () => void;
}

export function ProductQuickView({ product, open, onClose }: ProductQuickViewProps) {
  if (!product) return null;

  const availability = getProductAvailability(product);

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent>
        <ProductImage
          product={product}
          className="mb-4 aspect-square w-full rounded-lg border border-gt-border"
          sizes="360px"
        />
        <h2 className="font-display text-xl font-bold tracking-tight">{product.name}</h2>
        <PriceTag price={product.price} accent className="mt-3" />
        <p className="mt-2 text-sm text-gt-success">
          {availability.label}
          <span className="mx-1 text-gt-text-muted/40">·</span>
          {availability.detail}
        </p>
        {product.specsHighlight.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-1.5">
            {product.specsHighlight.map((spec) => (
              <li
                key={spec}
                className="type-caption rounded border border-gt-border px-2 py-0.5 font-mono text-gt-text-secondary"
              >
                {spec}
              </li>
            ))}
          </ul>
        )}
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild>
            <Link href={`/product/${product.slug}`} onClick={onClose}>
              Ver producto
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/compare?products=${product.slug}`} onClick={onClose}>
              <GitCompareArrows className="h-4 w-4" /> Comparar
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
