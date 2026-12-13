"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  OpsActionButton,
  OpsDataTable,
  OpsFormSheet,
  OpsMetricCard,
  OpsPanel,
  OpsTabs,
  type OpsColumn,
} from "@/components/dashboard/ops";
import { CategoryManager } from "@/components/dashboard/CategoryManager";
import { ProductCreateForm } from "@/components/dashboard/ProductCreateForm";
import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";
import type {
  CatalogProductRow,
  CategoryAdminRow,
} from "@/lib/dashboard/queries.server";

const LINE_FILTERS = [
  { id: "all", label: "Todas" },
  { id: "portatiles", label: "Portátiles" },
  { id: "tablets", label: "Tablets" },
  { id: "monitores", label: "Monitores" },
] as const;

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
  const [line, setLine] = useState<(typeof LINE_FILTERS)[number]["id"]>("all");
  const [condition, setCondition] = useState<"all" | "new" | "refurbished">(
    "all"
  );
  const [query, setQuery] = useState("");
  const [createOpen, setCreateOpen] = useState(false);

  const counts = useMemo(() => {
    const refurbished = products.filter((p) => p.condition === "refurbished").length;
    return {
      total: products.length,
      new: products.length - refurbished,
      refurbished,
    };
  }, [products]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((row) => {
      if (line !== "all" && row.category !== line) return false;
      if (condition !== "all" && row.condition !== condition) return false;
      if (!q) return true;
      return (
        row.name.toLowerCase().includes(q) ||
        row.slug.toLowerCase().includes(q) ||
        row.brand.toLowerCase().includes(q) ||
        (row.sku ?? "").toLowerCase().includes(q)
      );
    });
  }, [products, line, condition, query]);

  const columns: OpsColumn<CatalogProductRow>[] = [
    {
      key: "name",
      header: "Producto",
      render: (row) => (
        <div>
          <Link
            href={`/product/${row.slug}`}
            className="font-medium hover:text-[var(--ops-accent)]"
          >
            {row.name}
          </Link>
          <p className="ops-mono text-[11px] text-[var(--ops-text-tertiary)]">
            {row.slug}
          </p>
        </div>
      ),
    },
    {
      key: "category",
      header: "Línea",
      render: (row) => (
        <span className="capitalize text-[var(--ops-text-secondary)]">
          {row.category}
        </span>
      ),
    },
    {
      key: "condition",
      header: "Condición",
      render: (row) => (
        <Badge variant={row.condition === "refurbished" ? "warning" : "secondary"}>
          {row.condition === "refurbished" ? "Reacondicionado" : "Nuevo"}
        </Badge>
      ),
    },
    {
      key: "price",
      header: "Venta",
      align: "right",
      className: "ops-mono",
      render: (row) => formatMoney(row.priceCop),
    },
    {
      key: "cost",
      header: "Compra",
      align: "right",
      className: "ops-mono",
      render: (row) =>
        row.costCop == null ? (
          <span className="text-[var(--ops-text-tertiary)]">—</span>
        ) : (
          formatMoney(row.costCop)
        ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <OpsMetricCard
          label="Productos"
          value={counts.total}
          hint="Total de referencias en esta vista."
        />
        <OpsMetricCard
          label="Nuevos"
          value={counts.new}
          hint="Condición nueva. Son los que van a vitrina."
        />
        <OpsMetricCard
          label="Reacondicionados"
          value={counts.refurbished}
          hint="Marcados como 2da. Hoy no se publican en vitrina."
        />
        <OpsMetricCard
          label="Categorías"
          value={categories.length}
          hint="Áreas del catálogo (portátiles, tablets, periféricos)."
        />
      </div>

      <OpsTabs
        aria-label="Secciones del catálogo"
        defaultValue="products"
        items={[
          { id: "products", label: "Productos", count: products.length },
          { id: "categories", label: "Categorías", count: categories.length },
        ]}
      >
        {(tab) => {
          if (tab === "categories") {
            return <CategoryManager categories={categories} canWrite={canWrite} />;
          }

          return (
            <OpsPanel
              title="Listado"
              action={
                canWrite ? (
                  <OpsActionButton
                    variant="primary"
                    onClick={() => setCreateOpen(true)}
                  >
                    <Plus className="size-3.5" aria-hidden />
                    Nuevo
                  </OpsActionButton>
                ) : null
              }
              bodyClassName="!pt-3"
            >
              <div className="mb-3 flex flex-wrap gap-1.5">
                {LINE_FILTERS.map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setLine(f.id)}
                    className={cn(
                      "rounded px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors",
                      line === f.id
                        ? "bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
                        : "text-[var(--ops-text-secondary)] hover:bg-[#16161a] hover:text-[var(--ops-text-primary)]"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
                <span className="mx-1 w-px self-stretch bg-[#1f1f23]" aria-hidden />
                {(
                  [
                    { id: "all", label: "Cualquiera" },
                    { id: "new", label: "Nuevo" },
                    { id: "refurbished", label: "Reacondicionado" },
                  ] as const
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setCondition(f.id)}
                    className={cn(
                      "rounded px-2.5 py-1 text-[11px] font-semibold uppercase tracking-[0.04em] transition-colors",
                      condition === f.id
                        ? "bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
                        : "text-[var(--ops-text-secondary)] hover:bg-[#16161a] hover:text-[var(--ops-text-primary)]"
                    )}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <OpsDataTable
                columns={columns}
                data={[...filtered]}
                getRowId={(row) => row.slug}
                searchable
                searchPlaceholder="Buscar nombre o SKU…"
                searchValue={query}
                onSearch={setQuery}
                stickyFirstColumn
                emptyState={{
                  title: "Sin productos",
                  description: "Probá otro filtro o creá uno nuevo.",
                }}
              />
            </OpsPanel>
          );
        }}
      </OpsTabs>

      {canWrite ? (
        <OpsFormSheet
          open={createOpen}
          onOpenChange={setCreateOpen}
          title="Nuevo producto"
          description="Se publica según el provider del catálogo."
        >
          <ProductCreateForm categories={categories} />
        </OpsFormSheet>
      ) : null}
    </div>
  );
}
