import { SectionHeader } from "@/components/shared/SectionHeader";
import { CatalogWorkspace } from "@/components/dashboard/CatalogWorkspace";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import {
  getCatalogProducts,
  getCategoriesForAdmin,
} from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Catálogo | Operaciones",
  robots: { index: false, follow: false },
};

export default async function DashboardCatalogPage() {
  const actor = await requirePermission("catalog:read", "/dashboard/catalog");
  const canWrite = actorCan(actor, "catalog:write");
  const [products, categories] = await Promise.all([
    getCatalogProducts(),
    getCategoriesForAdmin(),
  ]);

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Catálogo"
        description={
          canWrite
            ? "Publicá y ordená lo que ve la tienda."
            : "Solo lectura."
        }
      />

      <CatalogWorkspace
        products={products}
        categories={categories}
        canWrite={canWrite}
      />
    </div>
  );
}
