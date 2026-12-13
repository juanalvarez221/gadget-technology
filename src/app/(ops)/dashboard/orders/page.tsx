import { OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { OrdersWorkspace } from "@/components/dashboard/OrdersWorkspace";
import { getActor, requirePermission } from "@/lib/auth/authorize.server";
import { can } from "@/lib/auth/permissions";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getOrdersSnapshot } from "@/lib/dashboard/queries.server";
import { parseOrdersListState } from "@/lib/ops/ordersListState";

export const metadata = {
  title: "Pedidos | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardOrdersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("orders:read", "/dashboard/orders");
  const params = await searchParams;
  const [orders, actor] = await Promise.all([getOrdersSnapshot(), getActor()]);
  const canWrite = actor ? can(actor.roles, "orders:write") : false;
  const initialListState = parseOrdersListState(params);

  if (!orders.available) {
    return (
      <div>
        <OpsPageHeader title="Pedidos" />
        <OpsEmpty
          variant="offline"
          title={NEEDS_DATABASE_COPY.title}
          description={NEEDS_DATABASE_COPY.description}
        />
      </div>
    );
  }

  return (
    <div>
      <OpsPageHeader
        title="Pedidos"
        description={
          canWrite
            ? "Detalle al tocar una fila. Filtrá por pago, comprobante o ciudad."
            : "Solo lectura. Tocá un pedido para el detalle."
        }
      />
      <OrdersWorkspace
        rows={orders.rows}
        byStatus={orders.byStatus}
        canWrite={canWrite}
        initialListState={initialListState}
      />
    </div>
  );
}
