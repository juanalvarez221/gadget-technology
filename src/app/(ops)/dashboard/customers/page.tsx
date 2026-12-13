import { OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import {
  CustomersWorkspace,
  type CustomersFilter,
} from "@/components/dashboard/CustomersWorkspace";
import { requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getCustomersSnapshot } from "@/lib/dashboard/queries.server";
import { readParam } from "@/lib/ops/listState";

export const metadata = {
  title: "Clientes | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

function parseFilter(
  params: Record<string, string | string[] | undefined>
): CustomersFilter {
  return readParam(params, "filter") === "repeat" ? "repeat" : "all";
}

export default async function DashboardCustomersPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requirePermission("orders:read", "/dashboard/customers");
  const params = await searchParams;
  const snapshot = await getCustomersSnapshot();
  const initialFilter = parseFilter(params);

  if (!snapshot.available) {
    return (
      <div>
        <OpsPageHeader title="Clientes" />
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
        title="Clientes"
        description="Contacto al tocar una fila. El historial se abre con su botón."
      />
      <CustomersWorkspace
        rows={snapshot.rows}
        totalCustomers={snapshot.totalCustomers}
        totalOrders={snapshot.totalOrders}
        repeatCustomers={snapshot.repeatCustomers}
        totalRevenueCop={snapshot.totalRevenueCop}
        initialFilter={initialFilter}
      />
    </div>
  );
}
