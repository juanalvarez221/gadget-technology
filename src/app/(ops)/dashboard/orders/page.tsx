import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { OrdersTable } from "@/components/dashboard/OrdersTable";
import { getActor, requirePermission } from "@/lib/auth/authorize.server";
import { can } from "@/lib/auth/permissions";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getOrdersSnapshot } from "@/lib/dashboard/queries.server";
import { getOrderStatusAdminLabel } from "@/modules/commerce/orderLifecycle";

export const metadata = {
  title: "Pedidos | Operaciones",
  robots: { index: false, follow: false },
};

export default async function DashboardOrdersPage() {
  await requirePermission("orders:read", "/dashboard/orders");
  const [orders, actor] = await Promise.all([getOrdersSnapshot(), getActor()]);
  const canWrite = actor ? can(actor.roles, "orders:write") : false;

  if (!orders.available) {
    return (
      <div className="space-y-8">
        <SectionHeader title="Pedidos" />
        <EmptyState {...NEEDS_DATABASE_COPY} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Pedidos"
        description={
          canWrite
            ? "Avanzá el estado; el cliente puede recibir aviso por correo."
            : "Solo lectura."
        }
      />

      {orders.byStatus.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {orders.byStatus.map((entry) => (
            <div
              key={entry.status}
              className="rounded-xl border border-border/60 bg-background/40 px-4 py-3"
            >
              <p className="text-xs text-muted">
                {getOrderStatusAdminLabel(entry.status)}
              </p>
              <p className="mt-1 text-2xl font-bold tabular-nums">{entry.count}</p>
            </div>
          ))}
        </div>
      )}

      <DashboardPanel title={`${orders.rows.length} recientes`}>
        <OrdersTable rows={orders.rows} canWrite={canWrite} />
      </DashboardPanel>
    </div>
  );
}
