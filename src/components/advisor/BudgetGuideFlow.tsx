"use client";

import { budgetRanges } from "@/data/advisorMock";
import { products } from "@/data/products";
import { ProductSuggestionCard } from "./ProductSuggestionCard";
import { cn } from "@/lib/cn";

interface BudgetGuideFlowProps {
  selectedRange: string | null;
  onSelect: (rangeId: string) => void;
}

export function BudgetGuideFlow({ selectedRange, onSelect }: BudgetGuideFlowProps) {
  const range = budgetRanges.find((r) => r.id === selectedRange);
  const filtered = range
    ? products.filter((p) => {
        if ("max" in range && range.max && !("min" in range)) return p.price <= range.max;
        if ("min" in range && range.min && "max" in range && range.max)
          return p.price >= range.min && p.price <= range.max;
        if ("min" in range && range.min && !("max" in range)) return p.price >= range.min;
        return true;
      }).slice(0, 3)
    : [];

  return (
    <div className="rounded-xl border border-border bg-surface/30 p-5">
      <h3 className="font-semibold">¿Cuánto quieres invertir?</h3>
      <p className="mt-1 text-sm text-muted">
        Elige un rango y revisa opciones reales del catálogo que encajan con tu presupuesto.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        {budgetRanges.map((r) => (
          <button
            key={r.id}
            onClick={() => onSelect(r.id)}
            className={cn(
              "rounded-lg border px-3 py-2 text-sm transition",
              selectedRange === r.id
                ? "border-cyan/40 bg-cyan/10 text-cyan"
                : "border-border hover:border-electric/30"
            )}
          >
            {r.label}
          </button>
        ))}
      </div>
      {filtered.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {filtered.map((p) => (
            <ProductSuggestionCard key={p.slug} product={p} compact />
          ))}
        </div>
      )}
    </div>
  );
}
