"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, Search } from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { OpsEmpty } from "./OpsEmpty";
import { OpsBanner } from "./OpsBanner";

export interface OpsColumn<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  sortable?: boolean;
  align?: "left" | "right" | "center";
  width?: string;
  className?: string;
}

export interface OpsDataTableProps<T> {
  columns: OpsColumn<T>[];
  data: T[];
  getRowId: (row: T) => string;
  loading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  emptyState?: { title: string; description?: string; action?: React.ReactNode };
  searchable?: boolean;
  searchPlaceholder?: string;
  onSearch?: (query: string) => void;
  searchValue?: string;
  sortState?: { key: string; direction: "asc" | "desc" };
  onSortChange?: (key: string) => void;
  rowActions?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (p: number) => void;
  };
  stickyFirstColumn?: boolean;
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  justUpdatedId?: string | null;
  toolbar?: React.ReactNode;
  className?: string;
}

function alignClass(align: OpsColumn<unknown>["align"]): string {
  if (align === "right") return "text-right";
  if (align === "center") return "text-center";
  return "text-left";
}

export function OpsDataTable<T>({
  columns,
  data,
  getRowId,
  loading,
  error,
  onRetry,
  emptyState,
  searchable,
  searchPlaceholder = "Buscar…",
  onSearch,
  searchValue,
  sortState,
  onSortChange,
  rowActions,
  onRowClick,
  pagination,
  stickyFirstColumn,
  selectable,
  selectedIds,
  onSelectionChange,
  justUpdatedId,
  toolbar,
  className,
}: OpsDataTableProps<T>) {
  const [localQuery, setLocalQuery] = useState("");
  const [focusIndex, setFocusIndex] = useState(-1);
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const query = searchValue ?? localQuery;

  const filtered = useMemo(() => {
    if (onSearch || !query.trim()) return data;
    const q = query.trim().toLowerCase();
    return data.filter((row) =>
      JSON.stringify(row).toLowerCase().includes(q)
    );
  }, [data, onSearch, query]);

  useEffect(() => {
    if (focusIndex < 0) return;
    const rows = bodyRef.current?.querySelectorAll<HTMLElement>("[data-ops-row]");
    rows?.[focusIndex]?.focus();
  }, [focusIndex]);

  function toggleSelect(id: string) {
    if (!onSelectionChange) return;
    const next = new Set(selectedIds ?? []);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    onSelectionChange(next);
  }

  function toggleAll() {
    if (!onSelectionChange) return;
    if ((selectedIds?.size ?? 0) === filtered.length) {
      onSelectionChange(new Set());
      return;
    }
    onSelectionChange(new Set(filtered.map(getRowId)));
  }

  const skeletonCols = columns.length + (selectable ? 1 : 0) + (rowActions ? 1 : 0);

  return (
    <div className={cn("space-y-3", className)}>
      {(searchable || toolbar) && (
        <div className="flex flex-wrap items-center gap-2">
          {searchable ? (
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-[var(--ops-text-tertiary)]"
                aria-hidden
              />
              <Input
                value={query}
                onChange={(e) => {
                  const v = e.target.value;
                  if (searchValue === undefined) setLocalQuery(v);
                  onSearch?.(v);
                }}
                placeholder={searchPlaceholder}
                className="h-9 border-[var(--ops-border)] bg-[var(--gt-bg)] pl-8 text-sm"
                aria-label={searchPlaceholder}
              />
            </div>
          ) : null}
          {toolbar}
        </div>
      )}

      {error ? (
        <OpsBanner
          variant="danger"
          title={error}
          description="No se pudo cargar esta tabla."
          dismissible={false}
        />
      ) : null}

      {error && onRetry ? (
        <Button type="button" size="sm" variant="secondary" onClick={onRetry}>
          Reintentar
        </Button>
      ) : null}

      {!error && loading ? (
        <div className="overflow-hidden rounded-[var(--ops-radius-md)] border border-[var(--ops-border)]">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {Array.from({ length: skeletonCols }).map((_, i) => (
                  <th key={i} className="px-3 py-2.5">
                    <div className="h-3 w-16 animate-pulse rounded bg-[var(--ops-border)]" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: 6 }).map((_, r) => (
                <tr key={r} className="border-t border-[var(--ops-border)]">
                  {Array.from({ length: skeletonCols }).map((_, c) => (
                    <td key={c} className="px-3 py-3">
                      <div className="h-3.5 w-full max-w-[120px] animate-pulse rounded bg-[var(--ops-border)]" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {!error && !loading && filtered.length === 0 ? (
        emptyState ? (
          <div className="rounded-[var(--ops-radius-md)] border border-dashed border-[var(--ops-border)]">
            <OpsEmpty
              title={emptyState.title}
              description={emptyState.description}
              action={
                emptyState.action
                  ? undefined
                  : undefined
              }
            />
            {emptyState.action ? (
              <div className="-mt-6 mb-8 flex justify-center">{emptyState.action}</div>
            ) : null}
          </div>
        ) : (
          <OpsEmpty title="Sin resultados" description="No hay filas para mostrar." />
        )
      ) : null}

      {!error && !loading && filtered.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-[var(--ops-radius-md)] border border-[var(--ops-border)]">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead className="sticky top-0 z-10 border-b border-[var(--ops-border)] bg-[color-mix(in_oklab,var(--gt-surface)_92%,transparent)] backdrop-blur-md">
                <tr>
                  {selectable ? (
                    <th className="w-10 px-3 py-2.5">
                      <input
                        type="checkbox"
                        aria-label="Seleccionar todas"
                        checked={
                          filtered.length > 0 &&
                          (selectedIds?.size ?? 0) === filtered.length
                        }
                        onChange={toggleAll}
                        className="size-3.5 accent-[var(--ops-accent)]"
                      />
                    </th>
                  ) : null}
                  {columns.map((col, colIndex) => (
                    <th
                      key={col.key}
                      style={col.width ? { width: col.width } : undefined}
                      className={cn(
                        "px-3 py-2.5 text-xs font-medium uppercase tracking-[0.06em] text-[var(--ops-text-tertiary)]",
                        alignClass(col.align),
                        stickyFirstColumn &&
                          colIndex === 0 &&
                          "sticky left-0 z-[11] bg-[var(--gt-surface)] shadow-[4px_0_8px_-4px_rgba(0,0,0,0.4)]"
                      )}
                    >
                      {col.sortable && onSortChange ? (
                        <button
                          type="button"
                          className="inline-flex items-center gap-1 transition-colors hover:text-[var(--ops-text-primary)]"
                          onClick={() => onSortChange(col.key)}
                        >
                          {col.header}
                          {sortState?.key === col.key ? (
                            sortState.direction === "asc" ? (
                              <ChevronUp className="size-3.5" />
                            ) : (
                              <ChevronDown className="size-3.5" />
                            )
                          ) : null}
                        </button>
                      ) : (
                        col.header
                      )}
                    </th>
                  ))}
                  {rowActions ? (
                    <th className="w-16 px-3 py-2.5 text-right text-xs font-medium uppercase tracking-[0.06em] text-[var(--ops-text-tertiary)]">
                      <span className="sr-only">Acciones</span>
                    </th>
                  ) : null}
                </tr>
              </thead>
              <tbody ref={bodyRef}>
                {filtered.map((row, index) => {
                  const id = getRowId(row);
                  const flash = justUpdatedId === id;
                  return (
                    <tr
                      key={id}
                      data-ops-row
                      tabIndex={onRowClick ? 0 : undefined}
                      onClick={() => onRowClick?.(row)}
                      onKeyDown={(e) => {
                        if (!onRowClick) return;
                        if (e.key === "Enter") {
                          e.preventDefault();
                          onRowClick(row);
                        }
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          setFocusIndex(Math.min(filtered.length - 1, index + 1));
                        }
                        if (e.key === "ArrowUp") {
                          e.preventDefault();
                          setFocusIndex(Math.max(0, index - 1));
                        }
                      }}
                      className={cn(
                        "border-b border-[var(--ops-border)] last:border-0 transition-colors duration-150",
                        onRowClick && "cursor-pointer",
                        "hover:bg-[var(--ops-row-hover)]",
                        flash && "bg-[var(--ops-success-subtle)]"
                      )}
                    >
                      {selectable ? (
                        <td className="px-3 py-2.5" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            aria-label={`Seleccionar ${id}`}
                            checked={selectedIds?.has(id) ?? false}
                            onChange={() => toggleSelect(id)}
                            className="size-3.5 accent-[var(--ops-accent)]"
                          />
                        </td>
                      ) : null}
                      {columns.map((col, colIndex) => (
                        <td
                          key={col.key}
                          className={cn(
                            "px-3 py-2.5 text-[var(--ops-text-primary)]",
                            alignClass(col.align),
                            col.className,
                            stickyFirstColumn &&
                              colIndex === 0 &&
                              "sticky left-0 z-[1] bg-[var(--gt-surface)] shadow-[4px_0_8px_-4px_rgba(0,0,0,0.35)]"
                          )}
                        >
                          {col.render(row)}
                        </td>
                      ))}
                      {rowActions ? (
                        <td
                          className="px-3 py-2.5 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {rowActions(row)}
                        </td>
                      ) : null}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {pagination && pagination.total > pagination.pageSize ? (
            <div className="flex items-center justify-between gap-3 text-xs text-[var(--ops-text-secondary)]">
              <span className="ops-mono">
                {(pagination.page - 1) * pagination.pageSize + 1}–
                {Math.min(pagination.page * pagination.pageSize, pagination.total)} de{" "}
                {pagination.total}
              </span>
              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={pagination.page <= 1}
                  onClick={() => pagination.onPageChange(pagination.page - 1)}
                  aria-label="Página anterior"
                >
                  <ChevronLeft className="size-4" />
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  disabled={
                    pagination.page * pagination.pageSize >= pagination.total
                  }
                  onClick={() => pagination.onPageChange(pagination.page + 1)}
                  aria-label="Página siguiente"
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </div>
          ) : null}
        </>
      ) : null}
    </div>
  );
}
