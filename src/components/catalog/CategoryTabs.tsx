"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { useCatalogCategories } from "@/components/catalog/CatalogProvider";
import { getCatalogHref } from "@/lib/catalogRoutes";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { ScrollFadeUnderline } from "@/components/shared/ScrollFadeUnderline";

interface CategoryTabsProps {
  active: string;
  search?: string;
}

function buildHref(category?: string, search?: string) {
  const base = getCatalogHref(category);
  if (!search?.trim()) return base;
  return `${base}?q=${encodeURIComponent(search.trim())}`;
}

export function CategoryTabs({ active, search }: CategoryTabsProps) {
  const categories = useCatalogCategories();
  const isOverview = active === "all";

  return (
    <nav aria-label="Filtrar por categoría (opcional)" className="relative">
      {isOverview && (
        <p className="mb-3 text-xs leading-relaxed text-gt-text-secondary">
          Podés recorrer todo libremente. Si querés acotar, usá una categoría — no es obligatorio.
        </p>
      )}
      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 left-0 z-10 w-6 bg-gradient-to-r from-gt-bg to-transparent sm:hidden" aria-hidden />
        <div className="pointer-events-none absolute inset-y-0 right-0 z-10 w-8 bg-gradient-to-l from-gt-bg to-transparent sm:hidden" aria-hidden />
        <div className="-mx-1 flex snap-x snap-mandatory gap-1 overflow-x-auto overscroll-x-contain touch-pan-x px-1 pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
          <TabLink
            href={buildHref(undefined, search)}
            active={active === "all"}
            label="Todos"
            emphasis={isOverview}
          />
          {categories.map((cat) => {
            const Icon = getCategoryIcon(cat.icon);
            return (
              <TabLink
                key={cat.id}
                href={buildHref(cat.slug, search)}
                active={active === cat.slug}
                label={cat.name}
                icon={<Icon className="h-3.5 w-3.5" strokeWidth={1.75} />}
              />
            );
          })}
        </div>
      </div>
    </nav>
  );
}

function TabLink({
  href,
  active,
  label,
  icon,
  emphasis,
}: {
  href: string;
  active: boolean;
  label: string;
  icon?: React.ReactNode;
  emphasis?: boolean;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group relative flex min-h-11 shrink-0 snap-start items-center gap-2 rounded-xl border px-3.5 py-3 text-sm font-medium transition-all duration-200 touch-manipulation",
        active
          ? emphasis
            ? "border-gt-yellow/50 bg-gt-yellow-glow text-gt-yellow shadow-[inset_0_0_0_1px_rgba(245,196,0,0.16)]"
            : "border-gt-border-accent bg-gt-surface-elevated text-foreground shadow-[inset_0_0_0_1px_rgba(245,196,0,0.12)]"
          : "border-transparent text-gt-text-secondary hover:border-gt-border hover:bg-gt-surface/60 hover:text-foreground"
      )}
      aria-current={active ? "page" : undefined}
    >
      {icon && (
        <span
          className={cn(
            "transition-colors",
            active ? "text-gt-yellow" : "text-gt-text-muted group-hover:text-gt-text-secondary"
          )}
        >
          {icon}
        </span>
      )}
      <span>{label}</span>
      {active && (
        <ScrollFadeUnderline
          mode="self"
          className="absolute inset-x-3 -bottom-px h-px bg-gt-yellow"
        />
      )}
    </Link>
  );
}
