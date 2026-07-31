"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { budgetRanges } from "@/data/advisorMock";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { ProductSuggestionCard } from "./ProductSuggestionCard";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

interface BudgetGuideFlowProps {
  selectedRange: string | null;
  onSelect: (rangeId: string) => void;
}

export function BudgetGuideFlow({ selectedRange, onSelect }: BudgetGuideFlowProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const products = useCatalogProducts();
  const range = budgetRanges.find((r) => r.id === selectedRange);
  const filtered = range
    ? products
        .filter((p) => {
          if ("max" in range && range.max && !("min" in range)) return p.price <= range.max;
          if ("min" in range && range.min && "max" in range && range.max)
            return p.price >= range.min && p.price <= range.max;
          if ("min" in range && range.min && !("max" in range)) return p.price >= range.min;
          return true;
        })
        .slice(0, 3)
    : [];

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root || !selectedRange) return;
      const cards = root.querySelectorAll("[data-budget-card]");
      if (!cards.length) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          cards,
          { autoAlpha: 0, y: 12 },
          { autoAlpha: 1, y: 0, duration: 0.35, stagger: 0.06, ease: "power2.out" }
        );
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [selectedRange, filtered.length], revertOnUpdate: true }
  );

  return (
    <div
      ref={rootRef}
      className="rounded-2xl border border-gt-border bg-gt-surface/40 p-4 sm:p-5"
    >
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="type-kicker text-gt-yellow">
            Atajo por presupuesto
          </p>
          <h2 className="mt-1 font-display text-lg font-bold tracking-tight text-foreground">
            ¿Cuánto invertís?
          </h2>
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-2">
        {budgetRanges.map((r) => {
          const active = selectedRange === r.id;
          return (
            <button
              key={r.id}
              type="button"
              onClick={() => onSelect(r.id)}
              className={cn(
                "cursor-pointer rounded-xl border px-3.5 py-2 text-sm font-medium transition-[border-color,background-color,color] duration-200 touch-manipulation",
                active
                  ? "border-gt-yellow bg-gt-yellow/10 text-gt-yellow"
                  : "border-gt-border text-gt-text-secondary hover:border-gt-border-accent hover:text-foreground"
              )}
            >
              {r.label}
            </button>
          );
        })}
      </div>

      {filtered.length > 0 && (
        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          {filtered.map((p) => (
            <div key={p.slug} data-budget-card>
              <ProductSuggestionCard product={p} compact />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
