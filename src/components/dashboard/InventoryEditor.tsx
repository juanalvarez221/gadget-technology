"use client";

import { useActionState, useEffect, useRef } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import { OpsDataTable, type OpsColumn } from "@/components/dashboard/ops";
import type { InventoryRow } from "@/lib/dashboard/queries.server";
import { setInventoryOnHandAction } from "@/modules/admin/inventory/inventoryActions.server";
import { INITIAL_INVENTORY_ACTION_STATE } from "@/modules/admin/inventory/inventoryActionState";

interface InventoryEditorProps {
  rows: readonly InventoryRow[];
  emphasizeLow?: boolean;
  canWrite: boolean;
  threshold: number;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function InventoryEditor({
  rows,
  emphasizeLow = false,
  canWrite,
  threshold,
}: InventoryEditorProps) {
  const [rowState, rowAction, rowPending] = useActionState(
    setInventoryOnHandAction,
    INITIAL_INVENTORY_ACTION_STATE
  );
  const toastedKey = useRef<string | null>(null);
  const justUpdatedId =
    rowState.status === "success" ? (rowState.slug ?? null) : null;

  useEffect(() => {
    if (rowState.status === "idle") return;
    const key = `${rowState.status}:${rowState.message}:${rowState.slug ?? ""}`;
    if (toastedKey.current === key) return;
    toastedKey.current = key;
    if (rowState.status === "success") {
      toast.success(rowState.message ?? "Stock actualizado");
    } else if (rowState.status === "error" && rowState.message) {
      toast.error(rowState.message);
    }
  }, [rowState]);

  const columns: OpsColumn<InventoryRow>[] = [
    {
      key: "name",
      header: "Producto",
      render: (row) => (
        <div>
          <div className="font-medium">{row.name}</div>
          <div className="ops-mono text-xs text-[var(--ops-text-tertiary)]">
            {row.slug}
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Categoría",
      render: (row) => (
        <span className="capitalize text-[var(--ops-text-secondary)]">
          {row.category}
        </span>
      ),
    },
    {
      key: "onHand",
      header: "Bodega",
      align: "right",
      className: "ops-mono",
      render: (row) => row.onHand,
    },
    {
      key: "reserved",
      header: "Reservado",
      align: "right",
      className: "ops-mono text-[var(--ops-text-secondary)]",
      render: (row) => row.reserved,
    },
    {
      key: "available",
      header: "Disponible",
      align: "right",
      className: "ops-mono",
      render: (row) => {
        const isLow = row.available <= threshold;
        return (
          <span
            className={cn(
              "font-medium",
              (emphasizeLow || isLow) && "text-[var(--ops-danger)]"
            )}
          >
            {row.available}
          </span>
        );
      },
    },
    {
      key: "updated",
      header: "Actualizado",
      render: (row) => (
        <span className="text-[var(--ops-text-secondary)]">
          {formatDate(row.updatedAt)}
        </span>
      ),
    },
  ];

  if (canWrite) {
    columns.push({
      key: "adjust",
      header: "Ajuste",
      width: "160px",
      render: (row) => (
        <form action={rowAction} className="inline-flex items-center gap-1.5">
          <input type="hidden" name="slug" value={row.slug} />
          <input
            name="onHand"
            type="number"
            min={row.reserved}
            max={1_000_000}
            step={1}
            defaultValue={row.onHand}
            required
            disabled={rowPending}
            aria-label={`Stock en bodega de ${row.name}`}
            className="ops-mono h-8 w-20 rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-2 text-right text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)]"
          />
          <button
            type="submit"
            disabled={rowPending}
            aria-label={`Guardar stock de ${row.name}`}
            className="inline-flex size-8 items-center justify-center rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] text-[var(--ops-text-secondary)] transition-colors hover:border-[var(--ops-accent)] hover:text-[var(--ops-accent)] disabled:opacity-50"
          >
            <Check className="size-3.5" />
          </button>
        </form>
      ),
    });
  }

  return (
    <OpsDataTable
      columns={columns}
      data={[...rows]}
      getRowId={(row) => row.slug}
      searchable
      searchPlaceholder="Buscar producto o SKU…"
      stickyFirstColumn
      justUpdatedId={justUpdatedId}
      emptyState={{
        title: "Sin productos",
        description: "No hay filas en esta vista.",
      }}
    />
  );
}
