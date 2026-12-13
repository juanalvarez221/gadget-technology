import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import type { Product } from "@/types/product";
import { ProductImage } from "@/components/shared/ProductImage";
import { cn } from "@/lib/cn";

interface ProductSuggestionCardProps {
  product: Product;
  /** Primera opción del Inspector. la que recomienda para este caso. */
  featured?: boolean;
  /** Cuando hay más de una, marca “alternativa”. */
  alternative?: boolean;
}

/**
 * Ancla visual de recomendación: solo foto + nombre.
 * El “por qué” vive en el mensaje del asesor, no en la tarjeta.
 */
export function ProductSuggestionCard({
  product,
  featured = false,
  alternative = false,
}: ProductSuggestionCardProps) {
  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn(
        "group flex flex-col overflow-hidden rounded-xl border bg-[#141416] transition",
        "hover:border-gt-yellow/35 hover:bg-[#18181c]",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow/60",
        featured
          ? "border-gt-yellow/40 shadow-[0_0_0_1px_rgba(255,120,0,0.12)]"
          : "border-border/60"
      )}
    >
      <div className="relative aspect-[4/3] w-full border-b border-border/40 bg-[#0e0e10]">
        <ProductImage
          product={product}
          className="absolute inset-0"
          sizes="(max-width: 640px) 80vw, 240px"
          imgClassName="p-3"
        />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3">
        {(featured || alternative) && (
          <span
            className={cn(
              "type-kicker text-[10px] uppercase tracking-[0.08em]",
              featured ? "text-gt-yellow" : "text-gt-text-secondary"
            )}
          >
            {featured ? "Para tu caso" : "Alternativa"}
          </span>
        )}
        <p className="line-clamp-2 text-sm font-medium leading-snug text-foreground">
          {product.name}
        </p>
        <span className="mt-auto inline-flex items-center gap-1 pt-1 text-[11px] text-gt-text-secondary transition group-hover:text-gt-yellow">
          Ver ficha
          <ArrowUpRight className="size-3 opacity-70" aria-hidden />
        </span>
      </div>
    </Link>
  );
}
