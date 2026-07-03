"use client";

import { brands } from "@/data/brands";
import { Input } from "@/components/ui/input";
import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";
import { SlidersHorizontal } from "lucide-react";

export interface FilterState {
  category: string;
  brand: string;
  use: string;
  budgetMax: number;
  inStockOnly: boolean;
  search: string;
}

interface ProductFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  className?: string;
}

const useOptions = [
  "Todos",
  "Estudio y trabajo",
  "Gaming",
  "Oficina en casa",
  "Creación de contenido",
  "Comercio y POS",
];

export function ProductFilters({ filters, onChange, className }: ProductFiltersProps) {
  const update = (partial: Partial<FilterState>) => onChange({ ...filters, ...partial });

  return (
    <aside className={cn("glass-card space-y-5 rounded-xl p-5", className)}>
      <div className="flex items-center gap-2 border-b border-border pb-4">
        <SlidersHorizontal className="h-4 w-4 text-cyan" />
        <h2 className="text-sm font-semibold">Refinar búsqueda</h2>
      </div>

      <div>
        <label htmlFor="filter-search" className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted">
          Buscar
        </label>
        <Input
          id="filter-search"
          placeholder="Ej. portátil, Logitech..."
          value={filters.search}
          onChange={(e) => update({ search: e.target.value })}
        />
      </div>

      <div>
        <label htmlFor="filter-brand" className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted">
          Marca
        </label>
        <select
          id="filter-brand"
          className="w-full rounded-lg border border-border bg-surface/50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-electric/40"
          value={filters.brand}
          onChange={(e) => update({ brand: e.target.value })}
        >
          <option value="">Todas las marcas</option>
          {brands.map((b) => (
            <option key={b} value={b}>{b}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-use" className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted">
          Para qué lo necesitas
        </label>
        <select
          id="filter-use"
          className="w-full rounded-lg border border-border bg-surface/50 px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-electric/40"
          value={filters.use}
          onChange={(e) => update({ use: e.target.value })}
        >
          {useOptions.map((u) => (
            <option key={u} value={u === "Todos" ? "" : u}>{u}</option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-budget" className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted">
          Presupuesto máximo
        </label>
        <p className="mb-2 text-sm font-medium">
          {filters.budgetMax > 0 ? formatMoney(filters.budgetMax) : "Sin límite"}
        </p>
        <input
          id="filter-budget"
          type="range"
          min={0}
          max={6000000}
          step={100000}
          value={filters.budgetMax}
          onChange={(e) => update({ budgetMax: Number(e.target.value) })}
          className="w-full accent-electric"
        />
      </div>

      <label className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-border px-3 py-2.5 text-sm">
        <input
          type="checkbox"
          checked={filters.inStockOnly}
          onChange={(e) => update({ inStockOnly: e.target.checked })}
          className="rounded accent-electric"
        />
        Solo productos disponibles
      </label>
    </aside>
  );
}
