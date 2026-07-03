import Link from "next/link";
import type { Product } from "@/types/product";
import { PriceTag } from "@/components/shared/PriceTag";
import { ProductBadge } from "@/components/shared/ProductBadge";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

interface ProductSuggestionCardProps {
  product: Product;
  compact?: boolean;
}

export function ProductSuggestionCard({ product, compact }: ProductSuggestionCardProps) {
  return (
    <div
      className={cn(
        "overflow-hidden rounded-xl border border-border/70 bg-background/50",
        !compact && "lab-card"
      )}
      style={{ borderLeft: `2px solid ${product.colorAccent}66` }}
    >
      <div
        className={cn(
          "flex items-center justify-center border-b border-border/40 blueprint-grid",
          compact ? "h-14" : "h-20"
        )}
        style={{ background: `linear-gradient(135deg, ${product.colorAccent}10, transparent)` }}
      >
        <span className="font-mono text-[10px] uppercase tracking-widest text-muted">{product.brand}</span>
      </div>
      <div className={cn("p-3", !compact && "p-4")}>
        <p className="line-clamp-2 text-sm font-medium leading-snug">{product.name}</p>
        <PriceTag price={product.price} size="sm" className="mt-2" />
        {!compact && (
          <>
            <div className="mt-2">
              <ProductBadge label={product.badges[0] ?? "Recomendado"} />
            </div>
            <p className="mt-2 text-xs leading-relaxed text-muted">{product.advisorReason}</p>
          </>
        )}
        <p className="mt-2 text-[11px] text-cyan/80">{product.recommendedUse}</p>
        <Button size="sm" variant="secondary" className="mt-3 w-full" asChild>
          <Link href={`/product/${product.slug}`}>Ver en catálogo</Link>
        </Button>
      </div>
    </div>
  );
}
