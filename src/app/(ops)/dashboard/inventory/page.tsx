import { PackagePlus } from "lucide-react";
import { InventoryWorkspace } from "@/components/dashboard/InventoryWorkspace";
import { OpsActionButton, OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getInventoryHub } from "@/lib/dashboard/queries.server";
import { getInventoryMode } from "@/modules/inventory/inventoryMode.server";
import { readInventoryListState } from "@/lib/ops/inventoryListState.server";

export const metadata = {
  title: "Inventario | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardInventoryPage({
  searchParams,
}: {
  searchParams: Promise<{
    cat?: string;
    q?: string;
    stock?: string;
    photo?: string;
    sort?: string;
    page?: string;
  }>;
}) {
  const actor = await requirePermission("inventory:read", "/dashboard/inventory");
  const params = await searchParams;
  const [hub, initialListState] = await Promise.all([
    getInventoryHub(),
    readInventoryListState(params),
  ]);
  const canWriteInventory = actorCan(actor, "inventory:write");
  const canWriteCatalog = actorCan(actor, "catalog:write");
  const inventoryMode = getInventoryMode();
  const lastSyncLabel = hub.lastEleventaSyncAt
    ? new Date(hub.lastEleventaSyncAt).toLocaleString("es-CO", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : null;

  if (!hub.available) {
    return (
      <div>
        <OpsPageHeader title="Inventario" />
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
        title="Inventario"
        description={
          inventoryMode === "eleventa"
            ? `Vendible = Eleventa − pendiente web · alerta ≤ ${hub.threshold}${
                lastSyncLabel ? ` · sync ${lastSyncLabel}` : ""
              }`
            : `Modo local · alerta ≤ ${hub.threshold}${
                lastSyncLabel ? ` · sync ${lastSyncLabel}` : ""
              }`
        }
        actions={
          canWriteCatalog ? (
            <OpsActionButton variant="primary" href="/dashboard/inventory/nuevo">
              <PackagePlus className="size-3.5" aria-hidden />
              Nuevo producto
            </OpsActionButton>
          ) : undefined
        }
      />
      <InventoryWorkspace
        products={hub.products}
        drafts={hub.drafts}
        categories={hub.categories}
        threshold={hub.threshold}
        lowStockCount={hub.lowStockCount}
        zeroStockCount={hub.zeroStockCount}
        inventoryMode={inventoryMode}
        canWriteCatalog={canWriteCatalog}
        canWriteInventory={canWriteInventory}
        initialListState={initialListState}
      />
    </div>
  );
}
