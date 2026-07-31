import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { InventoryWorkspace } from "@/components/dashboard/InventoryWorkspace";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getInventorySnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Inventario | Operaciones",
  robots: { index: false, follow: false },
};

export default async function DashboardInventoryPage() {
  const actor = await requirePermission("inventory:read", "/dashboard/inventory");
  const inventory = await getInventorySnapshot();
  const canWrite = actorCan(actor, "inventory:write");

  if (!inventory.available) {
    return (
      <div className="space-y-8">
        <SectionHeader title="Inventario" />
        <EmptyState {...NEEDS_DATABASE_COPY} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Inventario"
        description={
          canWrite
            ? `Manual por fila o importación CSV / Excel / JSON. Alerta ≤ ${inventory.threshold}.`
            : `Solo lectura. Alerta ≤ ${inventory.threshold}.`
        }
      />

      <InventoryWorkspace
        rows={inventory.rows}
        lowStock={inventory.lowStock}
        canWrite={canWrite}
        threshold={inventory.threshold}
      />
    </div>
  );
}
