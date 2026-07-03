import type { Product } from "@/types/product";
import { cn } from "@/lib/cn";

interface ProductGalleryProps {
  product: Product;
}

export function ProductGallery({ product }: ProductGalleryProps) {
  return (
    <div className="space-y-4">
      <div
        className={cn("flex aspect-square items-center justify-center rounded-xl glass-card")}
        style={{ background: `linear-gradient(145deg, ${product.colorAccent}20, transparent)` }}
      >
        <div className="text-center">
          <p className="text-lg font-semibold text-muted/80">{product.brand}</p>
          <p className="mt-1 text-xs text-muted">Imagen de producto — Fase 2: Cloudinary</p>
        </div>
      </div>
      <div className="grid grid-cols-4 gap-2">
        {[1, 2, 3, 4].map((i) => (
          <div
            key={i}
            className="aspect-square rounded-lg border border-border bg-surface/40"
            style={{ background: i === 1 ? `linear-gradient(135deg, ${product.colorAccent}15, transparent)` : undefined }}
          />
        ))}
      </div>
    </div>
  );
}
