import { cn } from "@/lib/cn";
import type { InventoryRow } from "@/lib/dashboard/queries.server";

interface InventoryTableProps {
  rows: readonly InventoryRow[];
  /** Highlights rows in red — used by the low-stock views. */
  emphasizeLow?: boolean;
}

function formatDate(value: string | null): string {
  if (!value) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function InventoryTable({ rows, emphasizeLow = false }: InventoryTableProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
        Sin productos para mostrar en este momento.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="pb-3 pr-4 font-medium">Producto</th>
            <th className="pb-3 pr-4 font-medium">Categoría</th>
            <th className="pb-3 pr-4 text-right font-medium">En bodega</th>
            <th className="pb-3 pr-4 text-right font-medium">Reservado</th>
            <th className="pb-3 pr-4 text-right font-medium">Disponible</th>
            <th className="pb-3 font-medium">Actualizado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.slug} className="border-b border-border last:border-0">
              <td className="py-3 pr-4">{row.name}</td>
              <td className="py-3 pr-4 capitalize text-muted">{row.category}</td>
              <td className="py-3 pr-4 text-right tabular-nums">{row.onHand}</td>
              <td className="py-3 pr-4 text-right tabular-nums text-muted">
                {row.reserved}
              </td>
              <td
                className={cn(
                  "py-3 pr-4 text-right font-medium tabular-nums",
                  emphasizeLow && "text-destructive"
                )}
              >
                {row.available}
              </td>
              <td className="py-3 text-muted">{formatDate(row.updatedAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
