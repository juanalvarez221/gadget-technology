"use client";

import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { cn } from "@/lib/cn";

interface CompareProductSelectorProps {
  selected: string[];
  onChange: (slugs: string[]) => void;
  max?: number;
}

export function CompareProductSelector({
  selected,
  onChange,
  max = 3,
}: CompareProductSelectorProps) {
  const products = useCatalogProducts();
  const toggle = (slug: string) => {
    if (selected.includes(slug)) {
      onChange(selected.filter((s) => s !== slug));
    } else if (selected.length < max) {
      onChange([...selected, slug]);
    }
  };

  return (
    <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      {products.map((p) => {
        const isSelected = selected.includes(p.slug);
        const disabled = !isSelected && selected.length >= max;
        return (
          <button
            key={p.slug}
            onClick={() => !disabled && toggle(p.slug)}
            disabled={disabled}
            className={cn(
              "rounded-lg border p-3 text-left text-sm transition",
              isSelected
                ? "border-electric bg-electric/10"
                : disabled
                  ? "border-border opacity-40 cursor-not-allowed"
                  : "border-border hover:border-electric/30"
            )}
          >
            <p className="line-clamp-2 font-medium">{p.name}</p>
            <p className="mt-1 text-xs text-muted">{p.brand}</p>
          </button>
        );
      })}
    </div>
  );
}
