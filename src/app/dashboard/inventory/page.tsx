import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { InventoryEditor } from "@/components/dashboard/InventoryEditor";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_SUPABASE_COPY } from "@/lib/dashboard/copy";
import { getInventorySnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Inventario | Centro de control",
  robots: { index: false, follow: false },
};

export default async function DashboardInventoryPage() {
  const actor = await requirePermission("inventory:read", "/dashboard/inventory");
  const inventory = await getInventorySnapshot();
  const canWrite = actorCan(actor, "inventory:write");

  if (!inventory.available) {
    return (
      <div className="space-y-8">
        <SectionHeader
          badge="Inventario"
          title="Existencias por producto."
          description="Este módulo depende de la base operativa de Supabase."
        />
        <EmptyState {...NEEDS_SUPABASE_COPY} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Inventario"
        title="Existencias por producto."
        description={
          canWrite
            ? `Disponible = en bodega menos reservado. Editá unidades o importá CSV. Stock bajo: ≤ ${inventory.threshold}.`
            : `Disponible = en bodega menos reservado. Tu rol es de solo lectura. Stock bajo: ≤ ${inventory.threshold}.`
        }
      />

      <DashboardPanel
        title="Alertas de stock bajo"
        description="Prioridad de reposición según unidades disponibles."
      >
        <InventoryEditor
          rows={inventory.lowStock}
          emphasizeLow
          canWrite={canWrite}
          threshold={inventory.threshold}
        />
      </DashboardPanel>

      <DashboardPanel
        title={`Inventario completo (${inventory.rows.length})`}
        description="Ordenado por unidades en bodega, de menor a mayor."
      >
        <InventoryEditor
          rows={inventory.rows}
          canWrite={canWrite}
          threshold={inventory.threshold}
        />
      </DashboardPanel>
    </div>
  );
}
