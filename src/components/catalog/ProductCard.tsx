"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { cva } from "class-variance-authority";
import { motion, useReducedMotion } from "framer-motion";
import type { Product } from "@/types/product";
import { getCategoryName } from "@/lib/categoryUtils";
import { storefrontCategoryForProduct } from "@/lib/catalog/productKind";
import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";
import type { GridPattern } from "@/lib/categoryExperiences";
import { ProductImage } from "@/components/shared/ProductImage";
import { useCart } from "@/hooks/useCart";
import { notifyAddedToCart } from "@/lib/cartToast";
import { useCatalogImpression } from "@/hooks/useCatalogImpression";
import { useRef } from "react";

const cardVariants = cva(
  "group relative flex overflow-hidden rounded-xl border bg-gt-surface transition-all duration-200 hover:border-gt-border-accent",
  {
    variants: {
      variant: {
        standard: "border-gt-border",
        recommended: "border-gt-border-accent bg-gt-surface-elevated",
        anchor: "border-gt-border-accent",
      },
      layout: {
        standard: "flex-col hover:-translate-y-[3px]",
        wide: "flex-col sm:flex-row hover:-translate-y-[2px]",
        featured: "flex-col lg:min-h-[420px] hover:-translate-y-[3px]",
        dense: "flex-col hover:-translate-y-[2px]",
        stack: "flex-col sm:flex-row sm:items-stretch",
      },
    },
    defaultVariants: { variant: "standard", layout: "standard" },
  }
);

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
  className?: string;
  index?: number;
  hideCategoryBadge?: boolean;
  layout?: GridPattern;
  imageSizes?: string;
}

export function ProductCard({
  product,
  onQuickView,
  className,
  index = 0,
  hideCategoryBadge = false,
  layout = "standard",
  imageSizes,
}: ProductCardProps) {
  const { add } = useCart();
  const cardRef = useRef<HTMLElement>(null);
  useCatalogImpression(product.slug, cardRef);
  const reduceMotion = useReducedMotion();
  const storefrontCategoryName = getCategoryName(storefrontCategoryForProduct(product));
  const isHorizontal = layout === "wide" || layout === "stack";
  const isFeatured = layout === "featured";
  const isDense = layout === "dense";

  return (
    <motion.article
      ref={cardRef}
      initial={reduceMotion ? false : { opacity: 0, y: 16 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={reduceMotion ? undefined : { once: true, margin: "-30px" }}
      transition={
        reduceMotion
          ? undefined
          : { delay: Math.min(index * 0.04, 0.16), duration: 0.35 }
      }
      className={cn(cardVariants({ variant: product.variant, layout }), className)}
    >
      <Link
        href={`/product/${product.slug}`}
        className={cn(
          "relative block",
          isHorizontal && "sm:w-[42%] sm:shrink-0",
          isFeatured && "lg:flex-1"
        )}
      >
        <div
          className={cn(
            "relative overflow-hidden border-gt-border",
            isHorizontal
              ? "aspect-[16/11] border-b sm:aspect-auto sm:h-full sm:min-h-[200px] sm:border-b-0 sm:border-r"
              : "aspect-square border-b",
            isFeatured && "aspect-[5/4] lg:aspect-auto lg:min-h-[220px]",
            isDense && "aspect-[5/4]"
          )}
        >
          <ProductImage
            product={product}
            className="absolute inset-0"
            sizes={
              imageSizes ??
              (isFeatured
                ? "(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 420px"
                : "(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 320px")
            }
            imgClassName={cn(
              "transition-transform duration-300 group-hover:scale-[1.03]",
              isDense ? "p-3" : "p-4 sm:p-5"
            )}
          />

          {!hideCategoryBadge && (
            <span className="absolute left-2.5 top-2.5 z-10 rounded border border-gt-border bg-gt-bg/90 px-2 py-1 text-xs text-gt-text-secondary backdrop-blur-sm">
              {storefrontCategoryName}
            </span>
          )}
        </div>
      </Link>

      <div
        className={cn(
          "flex flex-1 flex-col",
          isDense ? "p-3.5" : "p-4",
          isHorizontal && "sm:justify-center sm:p-5",
          isFeatured && "lg:p-6"
        )}
      >
        <Link href={`/product/${product.slug}`}>
          <h3
            className={cn(
              "font-semibold leading-[1.3] text-foreground transition-colors group-hover:text-gt-yellow",
              isFeatured ? "line-clamp-3 text-base lg:text-lg" : "line-clamp-2 text-sm",
              isDense && "text-sm"
            )}
          >
            {product.name}
          </h3>
        </Link>

        <div
          className={cn(
            "mt-2 flex flex-wrap gap-1.5",
            isHorizontal && "sm:mt-3"
          )}
        >
          {product.specsHighlight.slice(0, isDense ? 2 : 3).map((spec) => (
            <span
              key={spec}
              className="type-caption rounded border border-gt-border bg-gt-bg/40 px-2 py-0.5 font-mono text-gt-text-secondary"
            >
              {spec}
            </span>
          ))}
        </div>

        <div className={cn("mt-auto", isFeatured || isHorizontal ? "pt-5" : "pt-4")}>
          <span
            className={cn(
              "font-mono font-bold text-gt-yellow",
              isFeatured ? "text-2xl" : "text-xl",
              isDense && "text-lg"
            )}
          >
            {formatMoney(product.price)}
          </span>

          <div className={cn("mt-3 grid gap-2", isHorizontal || isFeatured ? "sm:grid-cols-2" : "grid-cols-2")}>
            <Link
              href={`/product/${product.slug}`}
              className="inline-flex h-11 cursor-pointer items-center justify-center rounded-lg border border-gt-border text-xs font-medium text-gt-text-secondary transition-all duration-200 touch-manipulation hover:border-gt-yellow hover:text-gt-yellow sm:h-10"
            >
              Ver producto
            </Link>
            <button
              type="button"
              onClick={() => {
                add(product.slug);
                notifyAddedToCart(product.name);
              }}
              className="inline-flex h-11 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gt-yellow text-xs font-bold text-gt-bg transition-all duration-200 touch-manipulation hover:bg-gt-yellow-hover sm:h-10"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              Añadir
            </button>
          </div>

          {onQuickView && (
            <button
              type="button"
              className="mt-1 inline-flex min-h-10 w-full cursor-pointer items-center justify-center text-center text-xs text-gt-text-secondary underline-offset-2 transition touch-manipulation hover:text-gt-yellow hover:underline"
              onClick={() => onQuickView(product)}
            >
              Vista rápida
            </button>
          )}
        </div>
      </div>
    </motion.article>
  );
}
