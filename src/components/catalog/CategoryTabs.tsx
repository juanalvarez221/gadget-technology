"use client";

import { cn } from "@/lib/cn";
import { categories } from "@/data/categories";

interface CategoryTabsProps {
  active: string;
  onChange: (slug: string) => void;
}

export function CategoryTabs({ active, onChange }: CategoryTabsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      <button
        onClick={() => onChange("all")}
        className={cn(
          "rounded-full px-4 py-1.5 text-sm transition",
          active === "all"
            ? "bg-electric/15 text-electric border border-electric/30"
            : "border border-border text-muted hover:text-foreground"
        )}
      >
        Todos
      </button>
      {categories.map((cat) => (
        <button
          key={cat.id}
          onClick={() => onChange(cat.slug)}
          className={cn(
            "rounded-full px-4 py-1.5 text-sm transition",
            active === cat.slug
              ? "bg-electric/15 text-electric border border-electric/30"
              : "border border-border text-muted hover:text-foreground"
          )}
        >
          {cat.name}
        </button>
      ))}
    </div>
  );
}
