"use client";

import type { Product } from "@/types/product";
import { PriceTag } from "@/components/shared/PriceTag";
import { ProductBadge } from "@/components/shared/ProductBadge";
import { getCategoryName } from "@/lib/categoryUtils";
import { cn } from "@/lib/cn";

interface ProductComparisonTableProps {
  products: Product[];
}

export function ProductComparisonTable({ products }: ProductComparisonTableProps) {
  if (products.length === 0) return null;

  const rows: { label: string; render: (p: Product) => React.ReactNode }[] = [
    { label: "Precio", render: (p) => <PriceTag price={p.price} oldPrice={p.oldPrice} size="sm" /> },
    { label: "Categoría", render: (p) => getCategoryName(p.category) },
    { label: "Marca", render: (p) => p.brand },
    { label: "Uso recomendado", render: (p) => p.recommendedUse },
    { label: "Característica clave", render: (p) => p.mainFeature },
    { label: "Ventajas", render: (p) => p.pros.slice(0, 2).join(" · ") },
    { label: "Consideraciones", render: (p) => p.considerations[0] },
    {
      label: "Disponibilidad",
      render: (p) => (
        <span className={cn("font-medium", p.stock > 0 ? "text-available" : "text-destructive")}>
          {p.stock > 0 ? "Disponible" : "Agotado"}
        </span>
      ),
    },
    { label: "Ideal para", render: (p) => p.bestFor },
  ];

  return (
    <div className="lab-card overflow-hidden rounded-xl">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-border bg-surface/50">
            <th className="w-36 p-4 text-left font-mono text-[10px] uppercase tracking-widest text-muted">
              Atributo
            </th>
            {products.map((p) => (
              <th key={p.id} className="min-w-[180px] border-l border-border/50 p-4 text-left align-top">
                <div
                  className="mb-3 flex h-24 items-center justify-center overflow-hidden rounded-lg border border-border/40"
                  style={{
                    background: `radial-gradient(ellipse at center, ${p.colorAccent}15, transparent), linear-gradient(180deg, rgba(7,11,24,0.5), transparent)`,
                  }}
                >
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                    {p.brand}
                  </span>
                </div>
                <p className="font-semibold leading-snug">{p.name}</p>
                {p.badges[0] && (
                  <div className="mt-2">
                    <ProductBadge label={p.badges[0]} />
                  </div>
                )}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr
              key={row.label}
              className={cn(
                "border-b border-border/60 last:border-0",
                i % 2 === 0 ? "bg-background/20" : "bg-surface/15"
              )}
            >
              <td className="p-4 font-mono text-[10px] uppercase tracking-wider text-muted">
                {row.label}
              </td>
              {products.map((p) => (
                <td key={p.id} className="border-l border-border/40 p-4 align-top leading-relaxed">
                  {row.render(p)}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
