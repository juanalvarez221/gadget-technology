import { ArrowLeft } from "lucide-react";
import { OpsActionButton, OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { ProductCreateForm } from "@/components/dashboard/ProductCreateForm";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import { getCategoriesForAdmin } from "@/lib/dashboard/queries.server";
import { inventoryBackHref } from "@/lib/ops/inventoryListState.server";

export const metadata = {
  title: "Nuevo producto | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardInventoryNewProductPage() {
  const actor = await requirePermission("inventory:read", "/dashboard/inventory");
  const canWrite = actorCan(actor, "catalog:write");
  const [categories, backHref] = await Promise.all([
    getCategoriesForAdmin(),
    inventoryBackHref(),
  ]);

  return (
    <div>
      <OpsPageHeader
        title="Nuevo producto"
        description="Nombre, foto y ficha. Queda publicado en la tienda con stock 0."
        actions={
          <OpsActionButton variant="ghost" href={backHref}>
            <ArrowLeft className="size-3.5" aria-hidden />
            Inventario
          </OpsActionButton>
        }
      />
      {canWrite ? (
        <ProductCreateForm categories={categories} />
      ) : (
        <OpsEmpty
          variant="denied"
          title="Sin permiso para crear"
          description="Hace falta rol de catálogo o administrador."
          action={{ label: "Volver a inventario", href: backHref }}
        />
      )}
    </div>
  );
}
