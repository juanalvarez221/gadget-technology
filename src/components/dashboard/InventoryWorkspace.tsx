"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useOptimistic,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Clock3,
  Download,
  FolderPlus,
  PackagePlus,
  Pencil,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/formatMoney";
import { isMissingProductPhoto } from "@/lib/productImages";
import {
  durations,
  easeOut,
  fadeSlideUp,
  layoutSpring,
  staggerContainer,
} from "@/lib/motion/presets";
import {
  OpsActionButton,
  OpsFormSheet,
  OpsMetricCard,
} from "@/components/dashboard/ops";
import { InventoryImportPanel } from "@/components/dashboard/InventoryImportPanel";
import { EleventaSyncPanel } from "@/components/dashboard/EleventaSyncPanel";
import { CategoryManager } from "@/components/dashboard/CategoryManager";
import { Button } from "@/components/ui/button";
import type {
  CategoryAdminRow,
  InventoryHubListItem,
} from "@/lib/dashboard/queries.server";
import type { InventoryMode } from "@/modules/inventory/inventoryMode";
import { archiveProductAction } from "@/modules/admin/catalog/catalogActions.server";
import { setInventoryOnHandAction } from "@/modules/admin/inventory/inventoryActions.server";
import { INITIAL_CATALOG_ACTION_STATE } from "@/modules/admin/catalog/catalogActionState";
import { INITIAL_INVENTORY_ACTION_STATE } from "@/modules/admin/inventory/inventoryActionState";
import {
  persistInventoryListState,
  persistInventoryScroll,
  consumeInventoryScroll,
  type InventoryListState,
  type InventorySort,
} from "@/lib/ops/inventoryListState";

const EXPORT_FORMATS = [
  { id: "csv", label: "CSV", hint: "Universal · Excel / Sheets" },
  { id: "xlsx", label: "Excel", hint: ".xlsx con catálogo" },
  { id: "tsv", label: "TSV", hint: "Tabulado · pegable" },
  { id: "json", label: "JSON", hint: "API / automatización" },
] as const;

const PAGE_SIZE = 24;

type OptimisticUpdate =
  | { type: "stock"; slug: string; onHand: number; previousOnHand: number }
  | { type: "archive"; slug: string; previous: InventoryHubListItem };

interface InventoryWorkspaceProps {
  products: readonly InventoryHubListItem[];
  drafts: readonly InventoryHubListItem[];
  categories: readonly CategoryAdminRow[];
  threshold: number;
  lowStockCount: number;
  zeroStockCount: number;
  inventoryMode: InventoryMode;
  canWriteCatalog: boolean;
  canWriteInventory: boolean;
  initialListState: InventoryListState;
}

function applyOptimistic(
  state: InventoryHubListItem[],
  update: OptimisticUpdate
): InventoryHubListItem[] {
  if (update.type === "archive") {
    return state.filter((p) => p.slug !== update.slug);
  }
  return state.map((p) => {
    if (p.slug !== update.slug) return p;
    const delta = update.onHand - p.onHand;
    return {
      ...p,
      onHand: update.onHand,
      available: Math.max(0, p.available + delta),
      updatedAt: new Date().toISOString(),
    };
  });
}

function marginFromCost(
  priceCop: number,
  costCop: number
): { pct: number; amount: number } {
  return {
    pct: Math.round(((priceCop - costCop) / costCop) * 1000) / 10,
    amount: priceCop - costCop,
  };
}

/** Costo + venta (+ margen) visibles en la tarjeta, sin entrar al detalle. */
function ProductPriceBlock({
  priceCop,
  costCop,
}: {
  priceCop: number;
  costCop: number | null;
}) {
  const hasCost = costCop != null && Number.isFinite(costCop);
  const margin =
    hasCost && costCop > 0 ? marginFromCost(priceCop, costCop) : null;

  return (
    <div className="overflow-hidden rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)]">
      <div className="grid grid-cols-2 divide-x divide-[var(--ops-border)]">
        <div className="px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
            Precio costo
          </p>
          <p
            className={cn(
              "ops-mono mt-1 text-[13px] font-semibold leading-none tabular-nums",
              hasCost
                ? "text-[var(--ops-text-primary)]"
                : "text-[var(--ops-text-tertiary)]"
            )}
          >
            {hasCost ? formatMoney(costCop) : "Sin costo"}
          </p>
        </div>
        <div className="px-2.5 py-2">
          <p className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
            Precio venta
          </p>
          <p className="ops-mono mt-1 text-[13px] font-bold leading-none tabular-nums text-[var(--ops-accent)]">
            {formatMoney(priceCop)}
          </p>
        </div>
      </div>
      {margin ? (
        <div className="flex items-center justify-between gap-2 border-t border-[var(--ops-border)] bg-black/15 px-2.5 py-1.5">
          <span className="text-[9px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
            Margen
          </span>
          <span
            className={cn(
              "ops-mono text-[11px] font-semibold tabular-nums",
              margin.amount >= 0
                ? "text-[var(--ops-success)]"
                : "text-[var(--ops-danger)]"
            )}
          >
            {margin.pct >= 0 ? "+" : ""}
            {margin.pct}% · {formatMoney(margin.amount)}
          </span>
        </div>
      ) : null}
    </div>
  );
}

function relativeUpdatedAt(iso: string | null): string | null {
  if (!iso) return null;
  const t = Date.parse(iso);
  if (!Number.isFinite(t)) return null;
  const diffMs = Date.now() - t;
  if (diffMs < 0) return "ahora";
  const mins = Math.floor(diffMs / 60_000);
  if (mins < 1) return "ahora";
  if (mins < 60) return `hace ${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `hace ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days === 1) return "ayer";
  if (days < 7) return `hace ${days} d`;
  return new Date(t).toLocaleDateString("es-CO", {
    day: "numeric",
    month: "short",
  });
}

export function InventoryWorkspace({
  products,
  drafts,
  categories,
  threshold,
  lowStockCount,
  zeroStockCount,
  inventoryMode,
  canWriteCatalog,
  canWriteInventory,
  initialListState,
}: InventoryWorkspaceProps) {
  const [list, setList] = useState<InventoryListState>(initialListState);
  const [baseProducts, setBaseProducts] = useState(() => [...products]);
  const [productsSnapshot, setProductsSnapshot] = useState(products);
  if (products !== productsSnapshot) {
    setProductsSnapshot(products);
    setBaseProducts([...products]);
  }
  const [optimisticProducts, applyOpt] = useOptimistic(
    baseProducts,
    applyOptimistic
  );
  const [, startTransition] = useTransition();
  const router = useRouter();
  const [justUpdatedId, setJustUpdatedId] = useState<string | null>(null);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const [importOpen, setImportOpen] = useState(false);
  const [categoriesOpen, setCategoriesOpen] = useState(false);

  const selectedCategory = list.category;
  const query = list.query;
  const stockFilter = list.stock;
  const photoFilter = list.photo;
  const sortMode = list.sort;

  function commitList(next: InventoryListState) {
    setList(next);
    persistInventoryListState(next);
  }

  function patchList(
    partial: Partial<InventoryListState>,
    resetPage = true
  ) {
    commitList({
      ...list,
      ...partial,
      page:
        partial.page !== undefined
          ? partial.page
          : resetPage
            ? 1
            : list.page,
    });
  }

  const filtered = useMemo(() => {
    const rows = optimisticProducts.filter((p) => {
      if (selectedCategory !== "all" && p.category !== selectedCategory)
        return false;
      if (stockFilter === "low" && p.available > threshold) return false;
      if (stockFilter === "zero" && p.available > 0) return false;
      if (photoFilter === "missing" && !isMissingProductPhoto(p.image))
        return false;
      const q = query.trim().toLowerCase();
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.slug.toLowerCase().includes(q) ||
        p.brand.toLowerCase().includes(q) ||
        (p.sku ?? "").toLowerCase().includes(q)
      );
    });
    if (sortMode === "recent") {
      return [...rows].sort((a, b) => {
        const at = a.updatedAt ? Date.parse(a.updatedAt) : 0;
        const bt = b.updatedAt ? Date.parse(b.updatedAt) : 0;
        if (bt !== at) return bt - at;
        return a.name.localeCompare(b.name, "es");
      });
    }
    return [...rows].sort((a, b) => a.name.localeCompare(b.name, "es"));
  }, [
    optimisticProducts,
    selectedCategory,
    stockFilter,
    photoFilter,
    query,
    threshold,
    sortMode,
  ]);

  const missingPhotoCount = optimisticProducts.filter((p) =>
    isMissingProductPhoto(p.image)
  ).length;
  const categoryCounts = new Map<string, number>();
  for (const p of optimisticProducts) {
    categoryCounts.set(p.category, (categoryCounts.get(p.category) ?? 0) + 1);
  }

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, list.page), pageCount);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  function rememberList() {
    persistInventoryListState(list);
    persistInventoryScroll();
  }

  useEffect(() => {
    persistInventoryListState(list);
  }, [list]);

  useEffect(() => {
    const y = consumeInventoryScroll();
    if (y == null) return;
    window.scrollTo(0, y);
  }, []);

  useEffect(() => {
    if (!exportOpen) return;
    const onPointer = (e: MouseEvent) => {
      if (!exportRef.current?.contains(e.target as Node)) setExportOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExportOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [exportOpen]);

  const saveStock = useCallback(
    (row: InventoryHubListItem, nextOnHand: number) => {
      if (!canWriteInventory) return;
      if (!Number.isInteger(nextOnHand) || nextOnHand < 0) return;
      if (nextOnHand === row.onHand) return;
      const previousOnHand = row.onHand;

      startTransition(async () => {
        applyOpt({
          type: "stock",
          slug: row.slug,
          onHand: nextOnHand,
          previousOnHand,
        });
        const fd = new FormData();
        fd.set("slug", row.slug);
        fd.set("onHand", String(nextOnHand));
        const result = await setInventoryOnHandAction(
          INITIAL_INVENTORY_ACTION_STATE,
          fd
        );
        if (result.status === "error") {
          toast.error(result.message ?? "No se pudo actualizar el stock");
          return;
        }
        setBaseProducts((prev) =>
          prev.map((p) => {
            if (p.slug !== row.slug) return p;
            const delta = nextOnHand - p.onHand;
            return {
              ...p,
              onHand: nextOnHand,
              available: Math.max(0, p.available + delta),
              updatedAt: new Date().toISOString(),
            };
          })
        );
        setJustUpdatedId(row.slug);
        toast.success(result.message ?? "Stock actualizado", {
          action: {
            label: "Deshacer",
            onClick: () => {
              startTransition(async () => {
                applyOpt({
                  type: "stock",
                  slug: row.slug,
                  onHand: previousOnHand,
                  previousOnHand: nextOnHand,
                });
                const undoFd = new FormData();
                undoFd.set("slug", row.slug);
                undoFd.set("onHand", String(previousOnHand));
                const undoResult = await setInventoryOnHandAction(
                  INITIAL_INVENTORY_ACTION_STATE,
                  undoFd
                );
                if (undoResult.status === "error") {
                  toast.error(
                    undoResult.message ?? "No se pudo deshacer el stock"
                  );
                  return;
                }
                setBaseProducts((prev) =>
                  prev.map((p) => {
                    if (p.slug !== row.slug) return p;
                    const delta = previousOnHand - p.onHand;
                    return {
                      ...p,
                      onHand: previousOnHand,
                      available: Math.max(0, p.available + delta),
                    };
                  })
                );
              });
            },
          },
        });
        window.setTimeout(() => setJustUpdatedId(null), 1600);
      });
    },
    [applyOpt, canWriteInventory]
  );

  const archiveRow = useCallback(
    (row: InventoryHubListItem) => {
      if (!canWriteCatalog) return;
      if (
        !window.confirm(
          `¿Archivar «${row.name}»? Deja de mostrarse en la tienda.`
        )
      ) {
        return;
      }
      startTransition(async () => {
        applyOpt({ type: "archive", slug: row.slug, previous: row });
        const fd = new FormData();
        fd.set("slug", row.slug);
        const result = await archiveProductAction(
          INITIAL_CATALOG_ACTION_STATE,
          fd
        );
        if (result.status === "error") {
          toast.error(result.message ?? "No se pudo archivar");
          return;
        }
        setBaseProducts((prev) => prev.filter((p) => p.slug !== row.slug));
        toast.success(result.message ?? "Producto archivado", {
          action: {
            label: "Deshacer",
            onClick: () => {
              toast.message("Reabrí el producto desde Inventario → Nuevo / sync.");
            },
          },
        });
      });
    },
    [applyOpt, canWriteCatalog]
  );

  return (
    <div className="space-y-5">
      {drafts.length > 0 ? (
        <div className="rounded-[var(--ops-radius-md)] border border-[var(--ops-warning)]/35 bg-[var(--ops-warning-subtle)] px-4 py-3 text-sm">
          <p className="font-semibold text-[var(--ops-warning)]">
            {drafts.length} borrador{drafts.length === 1 ? "" : "es"} desde
            Eleventa
          </p>
          <p className="mt-1 text-[var(--ops-text-secondary)]">
            Completá categoría, condición, fotos y copy antes de publicar.{" "}
            {inventoryMode === "eleventa"
              ? "No aparecen en la tienda hasta publicarlos."
              : null}
          </p>
          <ul className="mt-2 space-y-1">
            {drafts.slice(0, 8).map((d) => (
              <li key={d.slug} className="flex flex-wrap items-center gap-2">
                <span className="ops-mono text-xs">{d.sku ?? d.slug}</span>
                <span className="text-[var(--ops-text-secondary)]">{d.name}</span>
                {canWriteCatalog ? (
                  <OpsActionButton
                    variant="soft"
                    href={`/dashboard/inventory/${encodeURIComponent(d.slug)}`}
                    onClick={rememberList}
                  >
                    Completar
                  </OpsActionButton>
                ) : null}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <motion.div
        className="grid grid-cols-2 gap-3 sm:grid-cols-4"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {(
          [
            {
              label: "SKUs",
              value: optimisticProducts.length,
              hint: "Total de referencias en inventario, publicadas o no.",
            },
            {
              label: "Stock bajo",
              value: lowStockCount,
              danger: lowStockCount > 0,
              active: stockFilter === "low",
              onClick: () =>
                patchList({ stock: stockFilter === "low" ? "all" : "low" }),
              hint: "Unidades por debajo del umbral. Tocá para filtrar el listado.",
            },
            {
              label: "Bodega 0",
              value: zeroStockCount,
              active: stockFilter === "zero",
              onClick: () =>
                patchList({ stock: stockFilter === "zero" ? "all" : "zero" }),
              hint: "Sin unidades en bodega. Tocá para filtrar.",
            },
            {
              label: "Borradores",
              value: drafts.length,
              danger: drafts.length > 0,
              hint: "Fichas incompletas. No salen a vitrina hasta completarlas.",
            },
            {
              label: "Sin foto",
              value: missingPhotoCount,
              danger: missingPhotoCount > 0,
              active: photoFilter === "missing",
              onClick: () =>
                patchList({
                  photo: photoFilter === "missing" ? "all" : "missing",
                }),
              hint: "Les falta imagen. Tocá para filtrar y completar fotos.",
            },
          ] satisfies Array<{
            label: string;
            value: number;
            danger?: boolean;
            active?: boolean;
            onClick?: () => void;
            hint?: string;
          }>
        ).map((kpi) => (
          <motion.div key={kpi.label} variants={fadeSlideUp}>
            <OpsMetricCard
              label={kpi.label}
              value={kpi.value}
              active={kpi.active}
              onClick={kpi.onClick}
              hint={kpi.hint}
              valueClassName={
                kpi.danger ? "text-[var(--ops-danger)]" : undefined
              }
            />
          </motion.div>
        ))}
      </motion.div>

      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative min-w-0 flex-1">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ops-text-tertiary)]"
            aria-hidden
          />
          <input
            value={query}
            onChange={(e) => patchList({ query: e.target.value })}
            placeholder="Buscar por nombre, marca, SKU o URL…"
            className="h-10 w-full rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-bg)] pl-10 pr-3 text-sm outline-none transition-[border-color,box-shadow] focus-visible:border-[var(--ops-accent)]/50 focus-visible:shadow-[0_0_0_3px_var(--ops-accent-ring)]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] p-0.5">
            {(
              [
                { id: "all", label: "Todos" },
                { id: "low", label: "Bajo" },
                { id: "zero", label: "Bodega 0" },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => patchList({ stock: f.id })}
                className={cn(
                  "rounded-[5px] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] transition-colors",
                  stockFilter === f.id
                    ? "bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
                    : "text-[var(--ops-text-secondary)] hover:text-[var(--ops-text-primary)]"
                )}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="inline-flex rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] p-0.5">
            {(
              [
                { id: "name" as InventorySort, label: "A–Z" },
                { id: "recent" as InventorySort, label: "Últimos mod." },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => patchList({ sort: f.id })}
                className={cn(
                  "inline-flex items-center gap-1 rounded-[5px] px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-[0.05em] transition-colors",
                  sortMode === f.id
                    ? "bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
                    : "text-[var(--ops-text-secondary)] hover:text-[var(--ops-text-primary)]"
                )}
              >
                {f.id === "recent" ? (
                  <Clock3 className="size-3" aria-hidden />
                ) : null}
                {f.label}
              </button>
            ))}
          </div>

          {canWriteInventory ? (
            <div className="relative" ref={exportRef}>
              <OpsActionButton
                variant="soft"
                onClick={() => setExportOpen((v) => !v)}
                aria-expanded={exportOpen}
                aria-haspopup="menu"
              >
                <Download className="size-3.5" aria-hidden />
                Exportar
                <ChevronDown
                  className={cn(
                    "size-3.5 transition-transform",
                    exportOpen && "rotate-180"
                  )}
                  aria-hidden
                />
              </OpsActionButton>
              <AnimatePresence>
                {exportOpen ? (
                  <motion.div
                    role="menu"
                    initial={{ opacity: 0, y: 6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: 4, scale: 0.98 }}
                    transition={{ duration: durations.fast, ease: easeOut }}
                    className="absolute right-0 z-30 mt-2 w-64 overflow-hidden rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-surface)] shadow-2xl shadow-black/50"
                  >
                    <p className="border-b border-[var(--ops-border)] px-3 py-2 text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
                      Inventario actual
                    </p>
                    {EXPORT_FORMATS.map((fmt) => (
                      <a
                        key={fmt.id}
                        role="menuitem"
                        href={`/api/admin/inventory/template?format=${fmt.id}&filled=1`}
                        className="group flex items-start gap-3 px-3 py-2.5 transition-colors hover:bg-[var(--ops-accent-subtle)]"
                        onClick={() => setExportOpen(false)}
                      >
                        <span className="ops-mono mt-0.5 w-10 shrink-0 text-[10px] font-bold text-[var(--ops-accent)]">
                          {fmt.label}
                        </span>
                        <span>
                          <span className="block text-sm font-medium group-hover:text-[var(--ops-accent)]">
                            Descargar .{fmt.id}
                          </span>
                          <span className="block text-xs text-[var(--ops-text-tertiary)]">
                            {fmt.hint}
                          </span>
                        </span>
                      </a>
                    ))}
                  </motion.div>
                ) : null}
              </AnimatePresence>
            </div>
          ) : null}

          {canWriteInventory ? (
            <OpsActionButton variant="ghost" onClick={() => setImportOpen(true)}>
              <Upload className="size-3.5" aria-hidden />
              Importar
            </OpsActionButton>
          ) : null}

          {canWriteCatalog ? (
            <>
              <OpsActionButton
                variant="ghost"
                onClick={() => setCategoriesOpen(true)}
              >
                <FolderPlus className="size-3.5" aria-hidden />
                Categorías
              </OpsActionButton>
              <OpsActionButton
                variant="ghost"
                href="/dashboard/inventory/nuevo"
                onClick={rememberList}
              >
                <PackagePlus className="size-3.5" aria-hidden />
                Producto
              </OpsActionButton>
            </>
          ) : null}
        </div>
      </div>

      <div className="flex flex-col gap-4 xl:grid xl:grid-cols-[200px_minmax(0,1fr)]">
        <aside className="xl:sticky xl:top-4 xl:self-start">
          <p className="mb-2 px-1 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
            Categorías
          </p>
          <nav
            aria-label="Filtrar por categoría"
            className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 xl:mx-0 xl:flex-col xl:overflow-visible xl:pb-0"
          >
            <CategoryRailItem
              active={selectedCategory === "all"}
              label="Todas"
              count={optimisticProducts.length}
              onClick={() => patchList({ category: "all" })}
            />
            {categories.map((cat) => (
              <CategoryRailItem
                key={cat.slug}
                active={selectedCategory === cat.slug}
                label={cat.name}
                count={categoryCounts.get(cat.slug) ?? cat.productCount}
                onClick={() => patchList({ category: cat.slug })}
              />
            ))}
          </nav>
        </aside>

        <div className="min-w-0">
          <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="ops-display text-lg font-semibold tracking-tight">
              {photoFilter === "missing"
                ? "Sin packshot"
                : sortMode === "recent"
                  ? "Últimos modificados"
                  : selectedCategory === "all"
                    ? "Todo el inventario"
                    : (categories.find((c) => c.slug === selectedCategory)?.name ??
                      selectedCategory)}
            </h2>
            <span className="ops-mono text-xs text-[var(--ops-text-tertiary)]">
              {filtered.length}{" "}
              {filtered.length === 1 ? "producto" : "productos"}
              {sortMode === "recent" ? " · más recientes primero" : ""}
            </span>
          </div>

          {pageItems.length === 0 ? (
            <div className="rounded-[var(--ops-radius-md)] border border-dashed border-[var(--ops-border)] px-6 py-14 text-center">
              <p className="text-sm font-semibold">
                {photoFilter === "missing"
                  ? "Nada pendiente de foto"
                  : "Nada por acá"}
              </p>
              <p className="mt-1 text-sm text-[var(--ops-text-secondary)]">
                {photoFilter === "missing"
                  ? "En este recorte todos los SKUs ya tienen packshot."
                  : "Probá otro filtro o creá un producto en esta categoría."}
              </p>
              {canWriteCatalog ? (
                <div className="mt-4 flex justify-center">
                  <OpsActionButton
                    variant="soft"
                    href="/dashboard/inventory/nuevo"
                    onClick={rememberList}
                  >
                    Nuevo producto
                  </OpsActionButton>
                </div>
              ) : null}
            </div>
          ) : (
            <motion.div
              className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4"
              variants={staggerContainer}
              initial="initial"
              animate="animate"
              key={`${selectedCategory}-${stockFilter}-${photoFilter}-${sortMode}-${safePage}-${query}`}
            >
              {pageItems.map((row) => (
                <motion.div key={row.slug} variants={fadeSlideUp} layout>
                  <ProductCard
                    product={row}
                    categoryLabel={
                      categories.find((c) => c.slug === row.category)?.name ??
                      row.category
                    }
                    threshold={threshold}
                    canWriteInventory={canWriteInventory}
                    canWriteCatalog={canWriteCatalog}
                    showUpdated={sortMode === "recent"}
                    highlighted={justUpdatedId === row.slug}
                    onOpen={() => {
                      rememberList();
                      router.push(
                        `/dashboard/inventory/${encodeURIComponent(row.slug)}`
                      );
                    }}
                    onRemember={rememberList}
                    onStock={(n) => saveStock(row, n)}
                    onArchive={() => archiveRow(row)}
                  />
                </motion.div>
              ))}
            </motion.div>
          )}

          {filtered.length > PAGE_SIZE ? (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--ops-border)] pt-3">
              <p className="ops-mono text-xs text-[var(--ops-text-tertiary)]">
                {(safePage - 1) * PAGE_SIZE + 1}–
                {Math.min(safePage * PAGE_SIZE, filtered.length)} de{" "}
                {filtered.length}
              </p>
              <div className="flex items-center gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={safePage <= 1}
                  onClick={() => patchList({ page: safePage - 1 }, false)}
                >
                  Anterior
                </Button>
                <span className="ops-mono text-xs text-[var(--ops-text-secondary)]">
                  {safePage} / {pageCount}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={safePage >= pageCount}
                  onClick={() => patchList({ page: safePage + 1 }, false)}
                >
                  Siguiente
                </Button>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <OpsFormSheet
        open={importOpen}
        onOpenChange={setImportOpen}
        title="Importar / Sync"
        description="Stock Gadget o catálogo Eleventa."
        className="!max-w-2xl"
      >
        <div className="space-y-6">
          <EleventaSyncPanel />
          <InventoryImportPanel />
        </div>
      </OpsFormSheet>

      <OpsFormSheet
        open={categoriesOpen}
        onOpenChange={setCategoriesOpen}
        title="Categorías"
        description="Creá, editá o eliminá (solo si no tienen productos activos)."
        className="!max-w-xl"
      >
        <CategoryManager categories={categories} canWrite={canWriteCatalog} />
      </OpsFormSheet>
    </div>
  );
}

function ProductCard({
  product,
  categoryLabel,
  threshold,
  canWriteInventory,
  canWriteCatalog,
  showUpdated,
  highlighted,
  onOpen,
  onRemember,
  onStock,
  onArchive,
}: {
  product: InventoryHubListItem;
  categoryLabel: string;
  threshold: number;
  canWriteInventory: boolean;
  canWriteCatalog: boolean;
  showUpdated: boolean;
  highlighted: boolean;
  onOpen: () => void;
  onRemember: () => void;
  onStock: (next: number) => void;
  onArchive: () => void;
}) {
  const isZero = product.available <= 0;
  const isLow = product.available <= threshold;
  const updatedLabel = relativeUpdatedAt(product.updatedAt);
  const editHref = `/dashboard/inventory/${encodeURIComponent(product.slug)}`;

  return (
    <article
      className={cn(
        "flex h-full flex-col overflow-hidden rounded-[var(--ops-radius-md)] border bg-[var(--ops-surface)] transition-[border-color,box-shadow]",
        highlighted
          ? "border-[var(--ops-accent)]/50 shadow-[0_0_0_1px_var(--ops-accent-ring)]"
          : "border-[var(--ops-border)] hover:border-[var(--ops-accent)]/35"
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="relative aspect-[4/3] w-full shrink-0 overflow-hidden border-b border-[var(--ops-border)] bg-[var(--ops-bg)] text-left"
      >
        {product.image ? (
          // eslint-disable-next-line @next/next/no-img-element -- admin URLs may be absolute/relative
          <img
            src={product.image}
            alt=""
            className={cn(
              "size-full object-contain p-3",
              isMissingProductPhoto(product.image) && "opacity-40"
            )}
          />
        ) : (
          <span className="flex size-full items-center justify-center text-xs text-[var(--ops-text-tertiary)]">
            Sin imagen
          </span>
        )}
        {isMissingProductPhoto(product.image) ? (
          <span className="absolute left-2 top-2 rounded bg-black/60 px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide text-white">
            Sin foto
          </span>
        ) : null}
      </button>

      <div className="flex flex-1 flex-col gap-2.5 p-3">
        <div className="min-w-0">
          <div className="flex items-start justify-between gap-2">
            <p className="ops-mono text-[10px] text-[var(--ops-text-tertiary)]">
              {product.sku ?? product.slug}
            </p>
            {showUpdated && updatedLabel ? (
              <span className="inline-flex shrink-0 items-center gap-1 text-[10px] text-[var(--ops-accent)]">
                <Clock3 className="size-3" aria-hidden />
                {updatedLabel}
              </span>
            ) : null}
          </div>
          <h3 className="mt-0.5 line-clamp-2 text-sm font-semibold leading-snug">
            <Link
              href={editHref}
              onClick={onRemember}
              className="hover:text-[var(--ops-accent)]"
            >
              {product.name}
            </Link>
          </h3>
          <p className="mt-0.5 truncate text-[11px] text-[var(--ops-text-secondary)]">
            {product.brand} · {categoryLabel}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
            Stock
          </span>
          {canWriteInventory ? (
            <input
              type="number"
              min={product.reserved}
              max={1_000_000}
              step={1}
              defaultValue={product.onHand}
              key={`${product.slug}-${product.onHand}`}
              aria-label={`Stock de ${product.name}`}
              onClick={(e) => e.stopPropagation()}
              onBlur={(e) => {
                const n = Number.parseInt(e.target.value, 10);
                if (Number.isInteger(n)) onStock(n);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
              className="ops-mono h-8 w-16 rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)] px-2 text-right text-sm outline-none focus-visible:border-[var(--ops-accent)]/50"
            />
          ) : (
            <span className="ops-mono text-sm font-semibold">{product.onHand}</span>
          )}
          <span
            className={cn(
              "ops-mono text-[10px]",
              isZero
                ? "text-[var(--ops-danger)]"
                : isLow
                  ? "text-[var(--ops-warning)]"
                  : "text-[var(--ops-text-tertiary)]"
            )}
          >
            {product.available} disp.
          </span>
        </div>

        <ProductPriceBlock
          priceCop={product.priceCop}
          costCop={product.costCop}
        />

        <div className="mt-auto flex items-center gap-1.5 pt-1">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-8 flex-1 gap-1.5"
            asChild
          >
            <Link href={editHref} onClick={onRemember}>
              <Pencil className="size-3.5" />
              Editar
            </Link>
          </Button>
          {canWriteCatalog ? (
            <Button
              type="button"
              variant="ghost"
              size="sm"
              className="h-8 gap-1.5 text-[var(--ops-danger)]"
              aria-label={`Borrar ${product.name}`}
              onClick={(e) => {
                e.stopPropagation();
                onArchive();
              }}
            >
              <Trash2 className="size-3.5" />
              Borrar
            </Button>
          ) : null}
        </div>
      </div>
    </article>
  );
}

function CategoryRailItem({
  active,
  label,
  count,
  onClick,
}: {
  active: boolean;
  label: string;
  count: number;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onClick}
      whileHover={{ x: 3 }}
      whileTap={{ scale: 0.98 }}
      transition={{ duration: durations.micro, ease: easeOut }}
      className={cn(
        "group relative flex shrink-0 items-center justify-between gap-2 overflow-hidden rounded-[var(--ops-radius-md)] border px-3 py-2 text-left transition-colors xl:w-full xl:py-2.5",
        active
          ? "border-[var(--ops-accent)]/40 bg-[var(--ops-accent-subtle)]"
          : "border-[var(--ops-border)] bg-[var(--ops-surface)]/80 hover:bg-[var(--ops-row-hover)] xl:border-transparent"
      )}
    >
      {active ? (
        <motion.span
          layoutId="inv-cat-rail"
          className="absolute inset-y-1 left-0 hidden w-0.5 rounded-full bg-[var(--ops-accent)] xl:block"
          transition={layoutSpring}
        />
      ) : null}
      <span
        className={cn(
          "whitespace-nowrap text-sm font-medium xl:truncate",
          active ? "text-[var(--ops-accent)]" : "text-[var(--ops-text-primary)]"
        )}
      >
        {label}
      </span>
      <span className="ops-mono shrink-0 text-[11px] text-[var(--ops-text-tertiary)]">
        {count}
      </span>
    </motion.button>
  );
}
