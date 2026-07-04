"use client";

import type { Product } from "@/types/product";
import { PriceTag } from "@/components/shared/PriceTag";
import { getCategoryName } from "@/lib/categoryUtils";
import { cn } from "@/lib/cn";

interface ProductComparisonTableProps {
  products: Product[];
}

export function ProductComparisonTable({ products }: ProductComparisonTableProps) {
  if (products.length === 0) return null;

  const rows: { label: string; render: (p: Product) => React.ReactNode }[] = [
    { label: "Precio", render: (p) => <PriceTag price={p.price} size="sm" /> },
    { label: "Categoría", render: (p) => getCategoryName(p.category) },
    { label: "Marca", render: (p) => p.brand },
    { label: "Certeza", render: (p) => p.certainty },
    { label: "Perfil", render: (p) => p.certaintyProfile },
    { label: "Specs clave", render: (p) => p.specsHighlight.join(" · ") },
    { label: "Para quién sí", render: (p) => p.forWho.join(" · ") },
    { label: "Para quién no", render: (p) => p.notForWho.join(" · ") },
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
              <th key={p.slug} className="min-w-[180px] border-l border-border/50 p-4 text-left align-top">
                <div className="mb-3 flex h-24 items-center justify-center overflow-hidden rounded-lg border border-border/40 bg-gt-metal-dark">
                  <span className="font-mono text-[10px] uppercase tracking-widest text-muted">
                    {p.brand}
                  </span>
                </div>
                <p className="font-semibold leading-snug">{p.name}</p>
                <p className="mt-2 font-mono text-[10px] uppercase tracking-widest text-gt-yellow">
                  {p.variant === "recommended"
                    ? "Gadget lo recomienda"
                    : p.variant === "anchor"
                      ? "Referencia de gama alta"
                      : "Estándar"}
                </p>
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
                <td key={p.slug} className="border-l border-border/40 p-4 align-top leading-relaxed">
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
