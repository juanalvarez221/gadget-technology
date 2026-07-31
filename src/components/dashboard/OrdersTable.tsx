import { formatMoney } from "@/lib/formatMoney";
import type { OrderRow } from "@/lib/dashboard/queries.server";

interface OrdersTableProps {
  rows: readonly OrderRow[];
}

const STATUS_COLORS: Record<string, string> = {
  draft: "text-muted",
  pending_payment: "text-gadget",
  paid: "text-electric",
  fulfilled: "text-available",
  cancelled: "text-destructive",
  refunded: "text-cyan",
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  pending_payment: "Pago pendiente",
  paid: "Pagado",
  fulfilled: "Entregado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function OrdersTable({ rows }: OrdersTableProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
        Todavía no hay pedidos registrados.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="pb-3 pr-4 font-medium">Referencia</th>
            <th className="pb-3 pr-4 font-medium">Estado</th>
            <th className="pb-3 pr-4 text-right font-medium">Unidades</th>
            <th className="pb-3 pr-4 text-right font-medium">Subtotal</th>
            <th className="pb-3 font-medium">Creado</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.reference} className="border-b border-border last:border-0">
              <td className="py-3 pr-4 font-mono text-xs">{row.reference}</td>
              <td
                className={`py-3 pr-4 ${STATUS_COLORS[row.status] ?? "text-foreground"}`}
              >
                {STATUS_LABELS[row.status] ?? row.status}
              </td>
              <td className="py-3 pr-4 text-right tabular-nums">{row.itemCount}</td>
              <td className="py-3 pr-4 text-right tabular-nums">
                {formatMoney(row.subtotalCop)}
              </td>
              <td className="py-3 text-muted">{formatDate(row.createdAt)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
