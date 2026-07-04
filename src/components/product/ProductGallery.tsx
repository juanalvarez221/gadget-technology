import { Package } from "lucide-react";
import type { Product } from "@/types/product";
import { getCategoryName } from "@/lib/categoryUtils";

interface ProductGalleryProps {
  product: Product;
}

export function ProductGallery({ product }: ProductGalleryProps) {
  return (
    <div className="space-y-4">
      <div className="glass-card flex aspect-square flex-col items-center justify-center gap-3 rounded-xl bg-[radial-gradient(ellipse_at_center,rgba(245,196,0,0.08),transparent_62%)]">
        <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-gt-border bg-gt-metal-dark">
          <Package className="h-8 w-8 text-gt-yellow/70" />
        </div>
        <p className="text-lg font-semibold text-foreground/90">{product.brand}</p>
        <p className="font-mono text-[11px] uppercase tracking-widest text-gt-text-secondary">
          {getCategoryName(product.category)}
        </p>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[product.brand, product.category, product.certainty, product.variant].map((label) => (
          <div
            key={label}
            className="flex aspect-square items-center justify-center rounded-lg border border-border bg-surface/40 px-2 text-center font-mono text-[9px] uppercase tracking-widest text-gt-text-muted"
          >
            {label}
          </div>
        ))}
      </div>
    </div>
  );
}
