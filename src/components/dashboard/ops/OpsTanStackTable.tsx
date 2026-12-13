"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  flexRender,
  getCoreRowModel,
  getSortedRowModel,
  useReactTable,
  type ColumnDef,
  type SortingState,
} from "@tanstack/react-table";
import {
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  Search,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { OpsEmpty } from "./OpsEmpty";
import { OpsBanner } from "./OpsBanner";

export type OpsTanStackColumnDef<T> = ColumnDef<T, unknown>;

export interface OpsTanStackTableProps<T> {
  columns: OpsTanStackColumnDef<T>[];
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
  sorting?: SortingState;
  onSortingChange?: (sorting: SortingState) => void;
  manualSorting?: boolean;
  rowActions?: (row: T) => React.ReactNode;
  onRowClick?: (row: T) => void;
  pagination?: {
    page: number;
    pageSize: number;
    total: number;
    onPageChange: (p: number) => void;
  };
  selectable?: boolean;
  selectedIds?: Set<string>;
  onSelectionChange?: (ids: Set<string>) => void;
  justUpdatedId?: string | null;
  toolbar?: React.ReactNode;
  className?: string;
  skeletonRows?: number;
}

export function OpsTanStackTable<T>({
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
  sorting: controlledSorting,
  onSortingChange,
  manualSorting = false,
  rowActions,
  onRowClick,
  pagination,
  selectable,
  selectedIds,
  onSelectionChange,
  justUpdatedId,
  toolbar,
  className,
  skeletonRows = 8,
}: OpsTanStackTableProps<T>) {
  const [localQuery, setLocalQuery] = useState("");
  const [localSorting, setLocalSorting] = useState<SortingState>([]);
  const [focusIndex, setFocusIndex] = useState(-1);
  const bodyRef = useRef<HTMLTableSectionElement>(null);
  const query = searchValue ?? localQuery;
  const sorting = controlledSorting ?? localSorting;

  const filtered = useMemo(() => {
    if (onSearch || !query.trim()) return data;
    const q = query.trim().toLowerCase();
    return data.filter((row) =>
      JSON.stringify(row).toLowerCase().includes(q)
    );
  }, [data, onSearch, query]);

  const selectionColumn = useMemo<OpsTanStackColumnDef<T>[]>(() => {
    if (!selectable) return [];
    return [
      {
        id: "__select",
        enableSorting: false,
        header: ({ table }) => {
          const allIds = table.getRowModel().rows.map((r) => getRowId(r.original));
          const allSelected =
            allIds.length > 0 && allIds.every((id) => selectedIds?.has(id));
          return (
            <Checkbox
              aria-label="Seleccionar todas"
              checked={allSelected}
              onCheckedChange={() => {
                if (!onSelectionChange) return;
                if (allSelected) onSelectionChange(new Set());
                else onSelectionChange(new Set(allIds));
              }}
            />
          );
        },
        cell: ({ row }) => {
          const id = getRowId(row.original);
          return (
            <Checkbox
              aria-label={`Seleccionar ${id}`}
              checked={selectedIds?.has(id) ?? false}
              onCheckedChange={() => {
                if (!onSelectionChange) return;
                const next = new Set(selectedIds ?? []);
                if (next.has(id)) next.delete(id);
                else next.add(id);
                onSelectionChange(next);
              }}
              onClick={(e) => e.stopPropagation()}
            />
          );
        },
        size: 40,
      },
    ];
  }, [selectable, selectedIds, onSelectionChange, getRowId]);

  const actionsColumn = useMemo<OpsTanStackColumnDef<T>[]>(() => {
    if (!rowActions) return [];
    return [
      {
        id: "__actions",
        enableSorting: false,
        header: () => <span className="sr-only">Acciones</span>,
        cell: ({ row }) => (
          <div
            className="flex justify-end gap-1"
            onClick={(e) => e.stopPropagation()}
            onKeyDown={(e) => e.stopPropagation()}
          >
            {rowActions(row.original)}
          </div>
        ),
        size: 120,
      },
    ];
  }, [rowActions]);

  const tableColumns = useMemo(
    () => [...selectionColumn, ...columns, ...actionsColumn],
    [selectionColumn, columns, actionsColumn]
  );

  // TanStack Table returns unstable function identities; React Compiler skips this component.
  // eslint-disable-next-line react-hooks/incompatible-library -- required table API
  const table = useReactTable({
    data: filtered,
    columns: tableColumns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: manualSorting ? undefined : getSortedRowModel(),
    manualSorting,
    state: { sorting },
    onSortingChange: (updater) => {
      const next =
        typeof updater === "function" ? updater(sorting) : updater;
      if (onSortingChange) onSortingChange(next);
      else setLocalSorting(next);
    },
    getRowId: (row) => getRowId(row),
  });

  const rows = table.getRowModel().rows;

  useEffect(() => {
    if (focusIndex < 0) return;
    const els = bodyRef.current?.querySelectorAll<HTMLElement>("[data-ops-row]");
    els?.[focusIndex]?.focus();
  }, [focusIndex]);

  const colCount = tableColumns.length;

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
                className="h-9 border-[var(--ops-border)] bg-[var(--ops-bg)] pl-8 text-sm"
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
                {Array.from({ length: Math.max(colCount, 5) }).map((_, i) => (
                  <th key={i} className="px-3 py-2.5">
                    <Skeleton className="h-3 w-16" />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: skeletonRows }).map((_, r) => (
                <tr key={r} className="border-t border-[var(--ops-border)]">
                  {Array.from({ length: Math.max(colCount, 5) }).map((_, c) => (
                    <td key={c} className="px-3 py-3">
                      <Skeleton className="h-3.5 w-full max-w-[140px]" />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {!error && !loading && rows.length === 0 ? (
        <div className="rounded-[var(--ops-radius-md)] border border-dashed border-[var(--ops-border)]">
          <OpsEmpty
            title={emptyState?.title ?? "Sin resultados"}
            description={
              emptyState?.description ?? "No hay filas para mostrar."
            }
          />
          {emptyState?.action ? (
            <div className="-mt-6 mb-8 flex justify-center">{emptyState.action}</div>
          ) : null}
        </div>
      ) : null}

      {!error && !loading && rows.length > 0 ? (
        <>
          <div className="overflow-x-auto rounded-[var(--ops-radius-md)] border border-[var(--ops-border)]">
            <table className="w-full min-w-[560px] border-collapse text-sm">
              <thead className="sticky top-0 z-10 border-b border-[var(--ops-border)] bg-[color-mix(in_oklab,var(--ops-surface)_92%,transparent)] backdrop-blur-md">
                {table.getHeaderGroups().map((hg) => (
                  <tr key={hg.id}>
                    {hg.headers.map((header) => {
                      const canSort = header.column.getCanSort();
                      const sorted = header.column.getIsSorted();
                      return (
                        <th
                          key={header.id}
                          style={{
                            width:
                              header.getSize() !== 150
                                ? header.getSize()
                                : undefined,
                          }}
                          className={cn(
                            "px-3 py-2.5 text-left text-xs font-medium uppercase tracking-[0.06em] text-[var(--ops-text-tertiary)]",
                            header.id === "__actions" && "text-right"
                          )}
                        >
                          {header.isPlaceholder ? null : canSort ? (
                            <button
                              type="button"
                              className="inline-flex items-center gap-1 transition-colors hover:text-[var(--ops-text-primary)]"
                              onClick={header.column.getToggleSortingHandler()}
                            >
                              {flexRender(
                                header.column.columnDef.header,
                                header.getContext()
                              )}
                              {sorted === "asc" ? (
                                <ChevronUp className="size-3.5" />
                              ) : sorted === "desc" ? (
                                <ChevronDown className="size-3.5" />
                              ) : null}
                            </button>
                          ) : (
                            flexRender(
                              header.column.columnDef.header,
                              header.getContext()
                            )
                          )}
                        </th>
                      );
                    })}
                  </tr>
                ))}
              </thead>
              <tbody ref={bodyRef}>
                {rows.map((row, index) => {
                  const id = getRowId(row.original);
                  const flash = justUpdatedId === id;
                  return (
                    <tr
                      key={row.id}
                      data-ops-row
                      tabIndex={onRowClick ? 0 : undefined}
                      onClick={() => onRowClick?.(row.original)}
                      onKeyDown={(e) => {
                        if (!onRowClick) return;
                        if (e.key === "Enter") {
                          e.preventDefault();
                          onRowClick(row.original);
                        }
                        if (e.key === "ArrowDown") {
                          e.preventDefault();
                          setFocusIndex(Math.min(rows.length - 1, index + 1));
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
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={cn(
                            "px-3 py-2.5 text-[var(--ops-text-primary)]",
                            cell.column.id === "__actions" && "text-right"
                          )}
                        >
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext()
                          )}
                        </td>
                      ))}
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
                {Math.min(
                  pagination.page * pagination.pageSize,
                  pagination.total
                )}{" "}
                de {pagination.total}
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
