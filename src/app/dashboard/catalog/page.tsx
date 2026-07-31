import { SectionHeader } from "@/components/shared/SectionHeader";
import { CatalogTable } from "@/components/dashboard/CatalogTable";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import { getCatalogOverview, getCatalogProducts } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Catálogo | Centro de control",
  robots: { index: false, follow: false },
};

export default async function DashboardCatalogPage() {
  const actor = await requirePermission("catalog:read", "/dashboard/catalog");
  const [overview, products] = await Promise.all([
    getCatalogOverview(),
    getCatalogProducts(),
  ]);

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Catálogo"
        title="Productos publicados."
        description={`Se lee del proveedor activo (${
          overview.provider === "supabase" ? "Supabase" : "catálogo semilla"
        }), el mismo que ve la tienda. ${
          actorCan(actor, "catalog:write")
            ? "Tu rol puede editar productos desde la base de datos."
            : "Tu rol tiene acceso de solo lectura."
        }`}
      />

      <DashboardPanel
        title={`${products.length} productos`}
        description="Ordenados alfabéticamente. El enlace abre la ficha pública."
      >
        <CatalogTable rows={products} />
      </DashboardPanel>
    </div>
  );
}
