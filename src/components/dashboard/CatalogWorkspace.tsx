"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { CatalogTable } from "@/components/dashboard/CatalogTable";
import { CategoryManager } from "@/components/dashboard/CategoryManager";
import { ProductCreateForm } from "@/components/dashboard/ProductCreateForm";
import type {
  CatalogProductRow,
  CategoryAdminRow,
} from "@/lib/dashboard/queries.server";

type TabId = "products" | "categories" | "new";

interface CatalogWorkspaceProps {
  products: readonly CatalogProductRow[];
  categories: readonly CategoryAdminRow[];
  canWrite: boolean;
}

export function CatalogWorkspace({
  products,
  categories,
  canWrite,
}: CatalogWorkspaceProps) {
  const [tab, setTab] = useState<TabId>("products");

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "products", label: "Productos", count: products.length },
    { id: "categories", label: "Categorías", count: categories.length },
    ...(canWrite ? [{ id: "new" as const, label: "Alta" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Secciones del catálogo"
        className="flex flex-wrap gap-1 border-b border-border/70 pb-px"
      >
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "relative -mb-px px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-b-2 border-gadget text-foreground"
                  : "text-muted hover:text-foreground"
              )}
            >
              {item.label}
              {item.count !== undefined ? (
                <span className="ml-1.5 tabular-nums text-muted">{item.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {tab === "products" && (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Lo que ve la tienda. Tocá un nombre para abrir la ficha.
          </p>
          <CatalogTable rows={products} />
        </div>
      )}

      {tab === "categories" && (
        <CategoryManager categories={categories} canWrite={canWrite} />
      )}

      {tab === "new" && canWrite && (
        <ProductCreateForm categories={categories} />
      )}
    </div>
  );
}
