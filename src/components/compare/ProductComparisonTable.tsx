"use client";

import type { Product } from "@/types/product";
import { PriceTag } from "@/components/shared/PriceTag";
import { ProductImage } from "@/components/shared/ProductImage";
import { buildCompareRows } from "@/lib/compareInsight";
import { cn } from "@/lib/cn";

interface ProductComparisonTableProps {
  products: Product[];
  /** Highlight only differing rows first (default true). */
  prioritizeDiffs?: boolean;
  className?: string;
}

export function ProductComparisonTable({
  products,
  prioritizeDiffs = true,
  className,
}: ProductComparisonTableProps) {
  if (products.length === 0) return null;

  const rows = buildCompareRows(products);
  const displayRows = prioritizeDiffs
    ? rows
    : [...rows].sort((a, b) => a.label.localeCompare(b.label));

  return (
    <div className={cn("overflow-hidden rounded-xl border border-border/70 bg-surface/40", className)}>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="border-b border-border bg-gt-bg/60">
              <th className="sticky left-0 z-10 w-36 bg-gt-bg/95 p-3.5 text-left type-kicker text-muted sm:w-40 sm:p-4">
                Criterio
              </th>
              {products.map((p) => (
                <th
                  key={p.slug}
                  className="min-w-[160px] border-l border-border/50 p-3.5 text-left align-top sm:min-w-[180px] sm:p-4"
                >
                  <div className="relative mb-3 aspect-square w-full max-w-[120px] overflow-hidden rounded-lg border border-border/60">
                    <ProductImage
                      product={p}
                      className="absolute inset-0"
                      sizes="120px"
                      imgClassName="p-2"
                    />
                  </div>
                  <p className="type-kicker text-gt-text-muted">
                    {p.brand}
                  </p>
                  <p className="mt-1 font-semibold leading-snug text-foreground">{p.name}</p>
                  <p className="mt-2 type-kicker text-gt-yellow">
                    {p.variant === "recommended"
                      ? "Recomendado"
                      : p.variant === "anchor"
                        ? "Referencia alta"
                        : "Estándar"}
                  </p>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {displayRows.map((row, i) => (
              <tr
                key={row.id}
                className={cn(
                  "border-b border-border/50 last:border-0",
                  row.differs ? "bg-gt-yellow/[0.04]" : i % 2 === 0 ? "bg-background/20" : "bg-surface/10"
                )}
              >
                <td
                  className={cn(
                    "sticky left-0 z-10 p-3.5 type-kicker sm:p-4",
                    row.differs
                      ? "bg-gt-bg/95 text-gt-yellow"
                      : "bg-gt-bg/95 text-muted"
                  )}
                >
                  <span className="inline-flex items-center gap-1.5">
                    {row.differs && (
                      <span
                        className="h-1 w-1 shrink-0 rounded-full bg-gt-yellow"
                        aria-hidden
                      />
                    )}
                    {row.label}
                  </span>
                </td>
                {products.map((p) => {
                  const raw = row.values[p.slug] ?? "—";
                  const isPrice = row.id === "price";
                  return (
                    <td
                      key={p.slug}
                      className={cn(
                        "border-l border-border/40 p-3.5 align-top leading-relaxed sm:p-4",
                        row.differs && "text-foreground",
                        !row.differs && "text-gt-text-secondary"
                      )}
                    >
                      {isPrice ? (
                        <PriceTag price={Number(raw)} size="sm" />
                      ) : (
                        <span className="capitalize">{raw}</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="border-t border-border/60 px-4 py-2.5 type-kicker text-gt-text-muted">
        Filas con punto amarillo = diferencias reales entre opciones
      </p>
    </div>
  );
}
