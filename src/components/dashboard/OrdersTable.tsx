import { formatMoney } from "@/lib/formatMoney";
import type { OrderRow } from "@/lib/dashboard/queries.server";
import {
  getOrderStatusAdminLabel,
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";
import { OrderAdvanceButton } from "@/components/dashboard/OrderAdvanceButton";

interface OrdersTableProps {
  rows: readonly OrderRow[];
  canWrite?: boolean;
}

const STATUS_COLORS: Record<string, string> = {
  draft: "text-muted",
  pending_payment: "text-gadget",
  confirmed: "text-electric",
  preparing: "text-electric",
  shipped: "text-cyan",
  delivered: "text-available",
  cancelled: "text-destructive",
  refunded: "text-cyan",
  paid: "text-electric",
  fulfilled: "text-available",
};

function formatDate(value: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
  }).format(new Date(value));
}

export function OrdersTable({ rows, canWrite = false }: OrdersTableProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
        Todavía no hay pedidos registrados.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="pb-3 pr-4 font-medium">Referencia</th>
            <th className="pb-3 pr-4 font-medium">Estado</th>
            <th className="pb-3 pr-4 text-right font-medium">Unidades</th>
            <th className="pb-3 pr-4 text-right font-medium">Subtotal</th>
            <th className="pb-3 pr-4 font-medium">Creado</th>
            {canWrite ? <th className="pb-3 font-medium">Acción</th> : null}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const status = normalizeOrderStatus(row.status);
            return (
              <tr key={row.id} className="border-b border-border last:border-0">
                <td className="py-3 pr-4 font-mono text-xs">{row.reference}</td>
                <td className={`py-3 pr-4 ${STATUS_COLORS[status] ?? "text-foreground"}`}>
                  {getOrderStatusAdminLabel(status)}
                </td>
                <td className="py-3 pr-4 text-right tabular-nums">{row.itemCount}</td>
                <td className="py-3 pr-4 text-right tabular-nums">
                  {formatMoney(row.subtotalCop)}
                </td>
                <td className="py-3 pr-4 text-muted">{formatDate(row.createdAt)}</td>
                {canWrite ? (
                  <td className="py-3">
                    <OrderAdvanceButton orderId={row.id} status={row.status} />
                  </td>
                ) : null}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
