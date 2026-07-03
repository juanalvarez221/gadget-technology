"use client";

import Link from "next/link";
import type { Product } from "@/types/product";
import { Sheet, SheetContent } from "@/components/ui/sheet";
import { ProductBadge } from "@/components/shared/ProductBadge";
import { PriceTag } from "@/components/shared/PriceTag";
import { Button } from "@/components/ui/button";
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
        <div
          className="mb-4 flex h-40 items-center justify-center rounded-lg"
          style={{ background: `linear-gradient(135deg, ${product.colorAccent}22, transparent)` }}
        >
          <span className="text-muted">{product.brand}</span>
        </div>
        <div className="flex flex-wrap gap-1 mb-2">
          {product.badges.map((b) => (
            <ProductBadge key={b} label={b} />
          ))}
        </div>
        <h2 className="text-xl font-bold">{product.name}</h2>
        <PriceTag price={product.price} oldPrice={product.oldPrice} className="mt-2" />
        <p className="mt-3 text-sm text-muted">{product.description}</p>
        <p className="mt-2 text-sm text-cyan">{product.shortTip}</p>
        <div className="mt-6 flex flex-col gap-2">
          <Button asChild>
            <Link href={`/product/${product.slug}`} onClick={onClose}>Ver detalle completo</Link>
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
