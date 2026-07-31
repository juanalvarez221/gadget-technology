import Link from "next/link";
import type { Product } from "@/types/product";
import { PriceTag } from "@/components/shared/PriceTag";
import { ProductImage } from "@/components/shared/ProductImage";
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
    >
      <div
        className={cn(
          "relative border-b border-border/40",
          compact ? "h-20" : "h-28"
        )}
      >
        <ProductImage
          product={product}
          className="absolute inset-0"
          sizes="200px"
          imgClassName="p-2"
        />
      </div>
      <div className={cn("p-3", !compact && "p-4")}>
        <p className="line-clamp-2 text-sm font-medium leading-snug">{product.name}</p>
        <PriceTag price={product.price} size="sm" className="mt-2" />
        {!compact && (
          <>
            {product.specsHighlight.length > 0 && (
              <ul className="mt-2 flex flex-wrap gap-1">
                {product.specsHighlight.slice(0, 3).map((spec) => (
                  <li
                    key={spec}
                    className="type-caption rounded border border-gt-border px-1.5 py-0.5 font-mono text-gt-text-secondary"
                  >
                    {spec}
                  </li>
                ))}
              </ul>
            )}
            <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-muted">
              {product.verdict.split(/\n+/)[0]}
            </p>
          </>
        )}
        <Button size="sm" variant="secondary" className="mt-3 w-full" asChild>
          <Link href={`/product/${product.slug}`}>Ver en catálogo</Link>
        </Button>
      </div>
    </div>
  );
}
