import { redirect } from "next/navigation";

/** Catálogo unificado en Inventario. evita vista duplicada. */
export default function DashboardCatalogRedirect() {
  redirect("/dashboard/inventory");
}
