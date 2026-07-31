"use client";

import { useActionState } from "react";
import { cn } from "@/lib/cn";
import type { InventoryRow } from "@/lib/dashboard/queries.server";
import {
  INITIAL_INVENTORY_ACTION_STATE,
  importInventoryCsvAction,
  setInventoryOnHandAction,
  type InventoryActionState,
} from "@/app/dashboard/inventory/actions";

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

function StatusBanner({ state }: { state: InventoryActionState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      role="status"
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        state.status === "success"
          ? "border-border bg-muted/50 text-foreground"
          : "border-destructive/40 bg-destructive/10 text-destructive"
      )}
    >
      {state.message}
    </p>
  );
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
  const [csvState, csvAction, csvPending] = useActionState(
    importInventoryCsvAction,
    INITIAL_INVENTORY_ACTION_STATE
  );

  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
        Sin productos para mostrar. Ejecutá el seed del catálogo contra Supabase.
      </p>
    );
  }

  return (
    <div className="space-y-4">
      <StatusBanner state={rowState} />
      <StatusBanner state={csvState} />

      {canWrite && (
        <details className="rounded-lg border border-border bg-background/40 p-4">
          <summary className="cursor-pointer text-sm font-medium">
            Importar stock por CSV (slug,on_hand)
          </summary>
          <p className="mt-2 text-sm text-muted">
            Una fila por producto. Ideal para el ajuste con el equipo operativo.
            Ejemplo: <code className="text-xs">logitech-g203,25</code>
          </p>
          <form action={csvAction} className="mt-3 space-y-3">
            <textarea
              name="csvText"
              rows={6}
              required
              disabled={csvPending}
              placeholder={"slug,on_hand\nproducto-ejemplo,12"}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <button
              type="submit"
              disabled={csvPending}
              className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
            >
              {csvPending ? "Importando…" : "Aplicar CSV"}
            </button>
          </form>
        </details>
      )}

      <div className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted">
              <th className="pb-3 pr-4 font-medium">Producto</th>
              <th className="pb-3 pr-4 font-medium">Categoría</th>
              <th className="pb-3 pr-4 text-right font-medium">En bodega</th>
              <th className="pb-3 pr-4 text-right font-medium">Reservado</th>
              <th className="pb-3 pr-4 text-right font-medium">Disponible</th>
              <th className="pb-3 pr-4 font-medium">Actualizado</th>
              {canWrite && <th className="pb-3 font-medium">Ajuste</th>}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const isLow = row.available <= threshold;
              return (
                <tr key={row.slug} className="border-b border-border last:border-0">
                  <td className="py-3 pr-4">
                    <div className="font-medium">{row.name}</div>
                    <div className="text-xs text-muted">{row.slug}</div>
                  </td>
                  <td className="py-3 pr-4 capitalize text-muted">{row.category}</td>
                  <td className="py-3 pr-4 text-right tabular-nums">{row.onHand}</td>
                  <td className="py-3 pr-4 text-right tabular-nums text-muted">
                    {row.reserved}
                  </td>
                  <td
                    className={cn(
                      "py-3 pr-4 text-right font-medium tabular-nums",
                      (emphasizeLow || isLow) && "text-destructive"
                    )}
                  >
                    {row.available}
                  </td>
                  <td className="py-3 pr-4 text-muted">{formatDate(row.updatedAt)}</td>
                  {canWrite && (
                    <td className="py-3">
                      <form action={rowAction} className="flex items-center gap-2">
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
                          className="w-24 rounded-md border border-border bg-background px-2 py-1.5 text-right tabular-nums outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        />
                        <button
                          type="submit"
                          disabled={rowPending}
                          className="rounded-md border border-border px-2.5 py-1.5 text-xs font-medium hover:bg-muted/40 disabled:opacity-60"
                        >
                          Guardar
                        </button>
                      </form>
                    </td>
                  )}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
