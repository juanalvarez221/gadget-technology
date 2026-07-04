"use client";

import Link from "next/link";
import type { Product } from "@/types/product";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { PriceTag } from "@/components/shared/PriceTag";
import { Button } from "@/components/ui/button";
import { getCategoryName } from "@/lib/categoryUtils";
import { GitCompareArrows, MessageSquare } from "lucide-react";

interface ProductQuickViewProps {
  product: Product | null;
  open: boolean;
  onClose: () => void;
}

export function ProductQuickView({ product, open, onClose }: ProductQuickViewProps) {
  if (!product) return null;

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent>
        <div className="mb-4 flex h-40 flex-col items-center justify-center rounded-lg border border-border bg-gt-metal-dark">
          <span className="font-mono text-[10px] uppercase tracking-widest text-gt-yellow">
            {getCategoryName(product.category)}
          </span>
          <span className="mt-2 text-muted">{product.brand}</span>
        </div>
        <h2 className="text-xl font-bold">{product.name}</h2>
        <PriceTag price={product.price} className="mt-2" />
        <p className="mt-3 text-sm leading-relaxed text-muted">{product.verdict}</p>
        <p className="mt-3 font-mono text-[11px] text-gt-text-secondary">
          {product.specsHighlight.join(" · ")}
        </p>
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild>
            <Link href={`/product/${product.slug}`} onClick={onClose}>
              Ver detalle completo
            </Link>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/compare?products=${product.slug}`} onClick={onClose}>
              <GitCompareArrows className="h-4 w-4" /> Comparar
            </Link>
          </Button>
          <Button variant="ghost" asChild>
            <Link href="/advisor" onClick={onClose}>
              <MessageSquare className="h-4 w-4" /> Asesórate con Gadget
            </Link>
          </Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}
