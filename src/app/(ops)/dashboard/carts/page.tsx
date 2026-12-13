import { OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { CartsWorkspace } from "@/components/dashboard/CartsWorkspace";
import { requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import {
  getAbandonedCartStats,
  isCartSnapshotsEnabled,
  listAbandonedCartSnapshots,
} from "@/modules/commerce/CartSnapshot.server";

export const metadata = {
  title: "Carritos | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardCartsPage() {
  await requirePermission("orders:read", "/dashboard/carts");

  if (!isCartSnapshotsEnabled()) {
    return (
      <div>
        <OpsPageHeader
          title="Carritos"
          description="Retención de checkout abandonado."
        />
        <OpsEmpty
          title="Snapshots desactivados"
          description="Activá CART_SNAPSHOTS en el entorno para capturar carritos y recuperar ventas."
        />
      </div>
    );
  }

  const [carts, stats] = await Promise.all([
    listAbandonedCartSnapshots(50),
    getAbandonedCartStats(),
  ]);

  if (carts === null || stats === null) {
    return (
      <div>
        <OpsPageHeader title="Carritos" />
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
        title="Carritos"
        description="Cola de recuperación. WhatsApp cuando hay teléfono."
      />
      <CartsWorkspace carts={carts} stats={stats} />
    </div>
  );
}
