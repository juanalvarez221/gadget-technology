"use client";

import Link from "next/link";
import { ShoppingCart, CheckCircle2 } from "lucide-react";
import { motion } from "framer-motion";
import type { Product } from "@/types/product";
import { getCategoryName } from "@/lib/categoryUtils";
import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";

interface ProductCardProps {
  product: Product;
  onQuickView?: (product: Product) => void;
  className?: string;
  index?: number;
}

function specLine(product: Product): string {
  const values = Object.values(product.specs).slice(0, 3);
  return values.join(" · ");
}

export function ProductCard({ product, onQuickView, className, index = 0 }: ProductCardProps) {
  const inStock = product.stock > 0;
  const isTop =
    product.badges.includes("Recomendado") ||
    product.badges.includes("Mejor calidad/precio") ||
    product.rating >= 4.7;
  const animatedBorder = index < 2;

  return (
    <motion.article
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, margin: "-30px" }}
      transition={{ delay: Math.min(index * 0.06, 0.24), duration: 0.4 }}
      className={cn(
        "group relative flex cursor-pointer flex-col overflow-hidden rounded-xl border border-gt-border bg-gt-surface transition-all duration-200",
        "hover:-translate-y-[3px] hover:border-gt-border-accent hover:shadow-[0_8px_40px_rgba(245,196,0,0.08),0_0_0_1px_rgba(245,196,0,0.08)]",
        animatedBorder && "animated-border",
        className
      )}
    >
      {/* Imagen */}
      <Link href={`/product/${product.slug}`} className="relative block">
        <div className="relative flex aspect-square items-center justify-center overflow-hidden border-b border-gt-border bg-gt-metal-dark p-5">
          <div className="absolute inset-0 blueprint-grid opacity-15" aria-hidden />
          <span className="relative font-mono text-sm font-semibold uppercase tracking-[0.2em] text-gt-text-secondary/70 transition-transform duration-300 group-hover:scale-105">
            {product.brand}
          </span>

          {/* Badge categoría (top-left) */}
          <span className="absolute left-2.5 top-2.5 rounded border border-gt-border bg-gt-bg/85 px-2 py-1 text-[11px] text-gt-text-secondary">
            {getCategoryName(product.category)}
          </span>

          {/* TOP VENTAS (top-right) */}
          {isTop && (
            <span className="absolute right-2.5 top-2.5 rounded border border-gt-border-accent bg-gt-yellow-glow px-2 py-1 font-mono text-[10px] font-bold text-gt-yellow">
              TOP VENTAS
            </span>
          )}

          {/* ANALIZADO (bottom-left) */}
          <span className="absolute bottom-2.5 left-2.5 flex items-center gap-1 rounded border border-[rgba(34,197,94,0.25)] bg-[rgba(34,197,94,0.1)] px-2 py-1 font-mono text-[10px] text-gt-success">
            <CheckCircle2 className="h-3 w-3" />
            ANALIZADO
          </span>

          {!inStock && (
            <span className="absolute bottom-2.5 right-2.5 rounded bg-destructive/15 px-2 py-1 text-[10px] text-destructive">
              Agotado
            </span>
          )}
        </div>
      </Link>

      {/* Contenido */}
      <div className="flex flex-1 flex-col p-4">
        <Link href={`/product/${product.slug}`}>
          <h3 className="line-clamp-2 text-sm font-semibold leading-[1.3] text-foreground transition-colors group-hover:text-gt-yellow">
            {product.name}
          </h3>
        </Link>

        <p className="mt-1.5 line-clamp-1 font-mono text-[11px] text-gt-text-secondary">
          {specLine(product)}
        </p>

        <div className="mt-auto pt-4">
          <div className="flex items-baseline gap-2">
            <span className="font-mono text-[1.3rem] font-bold text-gt-yellow">
              {formatMoney(product.price)}
            </span>
            {product.oldPrice && (
              <span className="font-mono text-[0.85rem] text-gt-text-muted line-through">
                {formatMoney(product.oldPrice)}
              </span>
            )}
          </div>
          <p className="mt-1 text-xs text-gt-text-secondary">{product.recommendedUse}</p>

          {/* Botones */}
          <div className="mt-3 grid grid-cols-2 gap-2">
            <Link
              href={`/product/${product.slug}`}
              className="inline-flex h-9 cursor-pointer items-center justify-center rounded-lg border border-gt-border text-xs font-medium text-gt-text-secondary transition-all duration-200 hover:border-gt-yellow hover:text-gt-yellow"
            >
              Ver producto
            </Link>
            <button
              type="button"
              className="inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg bg-gt-yellow text-xs font-bold text-gt-bg transition-all duration-200 hover:bg-gt-yellow-hover hover:shadow-[0_0_16px_rgba(245,196,0,0.35)]"
            >
              <ShoppingCart className="h-3.5 w-3.5" />
              Añadir
            </button>
          </div>

          {onQuickView && (
            <button
              type="button"
              className="mt-2.5 w-full cursor-pointer text-center text-[11px] text-gt-text-secondary underline-offset-2 transition hover:text-gt-yellow hover:underline"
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
