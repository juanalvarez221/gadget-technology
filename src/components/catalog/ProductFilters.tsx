"use client";

import { useMemo, useState } from "react";
import { formatMoney } from "@/lib/formatMoney";
import {
  countActiveSpecFilters,
  getBrandsForScope,
  getBudgetCapForScope,
  getSpecFieldsForScope,
  getSpecOptionsForField,
  type CatalogFilterState,
  type SpecFilterField,
} from "@/lib/catalogFilters";
import { getCategoryExperience } from "@/lib/categoryExperiences";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/cn";
import { ChevronDown, SlidersHorizontal, X } from "lucide-react";
import type { Product } from "@/data/products";

export type FilterState = CatalogFilterState;

interface ProductFiltersProps {
  filters: FilterState;
  onChange: (filters: FilterState) => void;
  className?: string;
}

function FilterLabel({ children }: { children: React.ReactNode }) {
  return (
    <span className="mb-2.5 block type-kicker text-gt-text-muted">
      {children}
    </span>
  );
}

function Chip({
  active,
  onClick,
  children,
}: {
  active: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-3.5 py-2.5 text-left text-xs font-medium transition-colors duration-200 touch-manipulation",
        active
          ? "border-gt-yellow bg-gt-yellow-glow text-gt-yellow"
          : "border-gt-border bg-gt-surface/50 text-gt-text-secondary hover:border-gt-border-accent hover:text-foreground"
      )}
    >
      {children}
    </button>
  );
}

function BooleanSpecFilter({
  value,
  onChange,
}: {
  value: string;
  onChange: (value: string) => void;
}) {
  const options = [
    { id: "", label: "Cualquiera" },
    { id: "true", label: "Sí" },
    { id: "false", label: "No" },
  ] as const;

  return (
    <div className="flex flex-wrap gap-2">
      {options.map((opt) => (
        <Chip key={opt.id || "any"} active={value === opt.id} onClick={() => onChange(opt.id)}>
          {opt.label}
        </Chip>
      ))}
    </div>
  );
}

function SelectSpecFilter({
  field,
  scope,
  value,
  onChange,
  catalog,
}: {
  field: SpecFilterField;
  scope: string;
  value: string;
  onChange: (value: string) => void;
  catalog: Product[];
}) {
  const options = useMemo(
    () => getSpecOptionsForField(scope, field, catalog),
    [scope, field, catalog]
  );

  if (options.length === 0) return null;

  return (
    <div className="flex flex-wrap gap-2">
      <Chip active={!value} onClick={() => onChange("")}>
        Cualquiera
      </Chip>
      {options.map((opt) => (
        <Chip key={opt.value} active={value === opt.value} onClick={() => onChange(opt.value)}>
          {opt.label}
        </Chip>
      ))}
    </div>
  );
}

export function ProductFilters({
  filters,
  onChange,
  className,
}: ProductFiltersProps) {
  const catalog = useCatalogProducts();
  const scope = filters.category;
  const experience = getCategoryExperience(scope);
  const specFields = useMemo(() => getSpecFieldsForScope(scope), [scope]);
  const brands = useMemo(() => getBrandsForScope(scope, catalog), [scope, catalog]);
  const budgetCap = useMemo(() => getBudgetCapForScope(scope, catalog), [scope, catalog]);
  const budgetStep = budgetCap > 2000000 ? 100000 : 50000;
  const [mobileOpen, setMobileOpen] = useState(false);

  const update = (partial: Partial<FilterState>) => onChange({ ...filters, ...partial });

  const updateSpec = (fieldId: string, value: string) => {
    const next = { ...filters.specs };
    if (value) next[fieldId] = value;
    else delete next[fieldId];
    update({ specs: next });
  };

  const clearFilters = () =>
    onChange({
      ...filters,
      brand: "",
      budgetMax: 0,
      search: "",
      specs: {},
    });

  const activeSpecCount = countActiveSpecFilters(filters);
  const hasActiveFilters =
    filters.brand || filters.budgetMax > 0 || filters.search || activeSpecCount > 0;

  return (
    <aside
      className={cn(
        "lab-card w-full rounded-xl border border-gt-border p-4 sm:p-5",
        className
      )}
    >
      <div className="border-b border-gt-border pb-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <SlidersHorizontal className="h-4 w-4 shrink-0 text-gt-yellow" strokeWidth={1.75} />
              <h2 className="font-display text-sm font-bold tracking-tight">
                {experience.filterTitle}
              </h2>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-gt-text-secondary md:max-w-[22ch] lg:max-w-none">
              {experience.filterLead}
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            {hasActiveFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-gt-border-accent bg-gt-yellow-glow px-3 py-2 type-kicker text-gt-yellow transition hover:bg-gt-yellow/15 touch-manipulation"
              >
                <X className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}
            <button
              type="button"
              className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-gt-border text-gt-text-secondary transition hover:border-gt-border-accent hover:text-foreground touch-manipulation lg:hidden"
              aria-expanded={mobileOpen}
              aria-controls="catalog-filter-panel"
              onClick={() => setMobileOpen((v) => !v)}
            >
              <ChevronDown
                className={cn("h-4 w-4 transition-transform duration-200", mobileOpen && "rotate-180")}
              />
              <span className="sr-only">{mobileOpen ? "Ocultar filtros" : "Mostrar filtros"}</span>
            </button>
          </div>
        </div>
      </div>

      <div
        id="catalog-filter-panel"
        className={cn(
          "space-y-6 pt-4",
          !mobileOpen && "hidden lg:block"
        )}
      >
        <section>
          <FilterLabel>Buscar</FilterLabel>
          <Input
            id="filter-search"
            placeholder="Modelo, VRAM, 4K…"
            value={filters.search}
            onChange={(e) => update({ search: e.target.value })}
          />
        </section>

        <section>
          <FilterLabel>Presupuesto máximo</FilterLabel>
          <p className="mb-3 font-display text-lg font-bold tracking-tight text-foreground">
            {filters.budgetMax > 0 ? formatMoney(filters.budgetMax) : "Sin límite"}
          </p>
          <div className="py-3 touch-manipulation">
            <input
              id="filter-budget"
              type="range"
              min={0}
              max={budgetCap}
              step={budgetStep}
              value={filters.budgetMax}
              onChange={(e) => update({ budgetMax: Number(e.target.value) })}
              className="h-2 w-full accent-gt-yellow"
            />
          </div>
        </section>

        {specFields.map((field) => {
          return (
            <div key={field.id}>
              <FilterLabel>{field.label}</FilterLabel>
              {field.type === "boolean" ? (
                <BooleanSpecFilter
                  value={filters.specs[field.id] ?? ""}
                  onChange={(v) => updateSpec(field.id, v)}
                />
              ) : (
                <SelectSpecFilter
                  field={field}
                  scope={scope}
                  value={filters.specs[field.id] ?? ""}
                  onChange={(v) => updateSpec(field.id, v)}
                  catalog={catalog}
                />
              )}
            </div>
          );
        })}

        <section>
          <FilterLabel>Marca</FilterLabel>
          <select
            id="filter-brand"
            className="w-full rounded-lg border border-gt-border bg-gt-surface/80 px-3 py-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-gt-yellow/40"
            value={filters.brand}
            onChange={(e) => update({ brand: e.target.value })}
          >
            <option value="">Todas</option>
            {brands.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </section>
      </div>
    </aside>
  );
}
