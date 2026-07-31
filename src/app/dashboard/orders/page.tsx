import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { OrdersTable } from "@/components/dashboard/OrdersTable";
import { requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_SUPABASE_COPY } from "@/lib/dashboard/copy";
import { getOrdersSnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Pedidos | Centro de control",
  robots: { index: false, follow: false },
};

const STATUS_LABELS: Record<string, string> = {
  draft: "Borrador",
  pending_payment: "Pago pendiente",
  paid: "Pagado",
  fulfilled: "Entregado",
  cancelled: "Cancelado",
  refunded: "Reembolsado",
};

export default async function DashboardOrdersPage() {
  await requirePermission("orders:read", "/dashboard/orders");
  const orders = await getOrdersSnapshot();

  if (!orders.available) {
    return (
      <div className="space-y-8">
        <SectionHeader
          badge="Pedidos"
          title="Flujo de ventas."
          description="Este módulo depende de la base operativa de Supabase."
        />
        <EmptyState {...NEEDS_SUPABASE_COPY} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Pedidos"
        title="Flujo de ventas."
        description="Referencias, estado y subtotal de los pedidos registrados. Los datos de contacto del cliente no se exponen en el panel."
      />

      {orders.byStatus.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {orders.byStatus.map((entry) => (
            <div key={entry.status} className="lab-card rounded-xl p-5">
              <p className="type-kicker text-muted">
                {STATUS_LABELS[entry.status] ?? entry.status}
              </p>
              <p className="mt-2 text-3xl font-bold tabular-nums">{entry.count}</p>
            </div>
          ))}
        </div>
      )}

      <DashboardPanel
        title={`Últimos ${orders.rows.length} pedidos`}
        description={`Total histórico: ${orders.total}.`}
      >
        <OrdersTable rows={orders.rows} />
      </DashboardPanel>
    </div>
  );
}
