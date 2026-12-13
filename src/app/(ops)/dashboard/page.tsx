import { PackagePlus } from "lucide-react";
import {
  OpsActionButton,
  OpsEmpty,
  OpsPageHeader,
} from "@/components/dashboard/ops";
import { ResumenWorkspace } from "@/components/dashboard/ResumenWorkspace";
import { requirePermission } from "@/lib/auth/authorize.server";
import { can, isPermission } from "@/lib/auth/permissions";
import {
  getAiUsageSnapshot,
  getCatalogOverview,
  getConversationsSnapshot,
  getMetricsSnapshot,
  getOrdersSnapshot,
} from "@/lib/dashboard/queries.server";
import { getAbandonedCartStats } from "@/modules/commerce/CartSnapshot.server";

export const metadata = {
  title: "Panel | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

interface DashboardPageProps {
  searchParams: Promise<{ denied?: string }>;
}

export default async function DashboardHomePage({
  searchParams,
}: DashboardPageProps) {
  const actor = await requirePermission("dashboard:view", "/dashboard");
  const params = await searchParams;
  const denied =
    typeof params.denied === "string" && isPermission(params.denied)
      ? params.denied
      : null;

  const [catalog, orders, conversations, aiUsage, metrics, cartStats] =
    await Promise.all([
      getCatalogOverview(),
      can(actor.roles, "orders:read")
        ? getOrdersSnapshot()
        : Promise.resolve(null),
      can(actor.roles, "conversations:read")
        ? getConversationsSnapshot()
        : Promise.resolve(null),
      can(actor.roles, "ai:read")
        ? getAiUsageSnapshot(7)
        : Promise.resolve(null),
      can(actor.roles, "metrics:read")
        ? getMetricsSnapshot(14)
        : Promise.resolve(null),
      can(actor.roles, "orders:read")
        ? getAbandonedCartStats()
        : Promise.resolve(null),
    ]);

  const canCreateProduct = can(actor.roles, "catalog:write");
  const pendingInFlight = orders?.available
    ? orders.byStatus
        .filter((s) =>
          ["pending_payment", "confirmed", "preparing", "shipped"].includes(
            s.status
          )
        )
        .reduce((sum, s) => sum + s.count, 0)
    : 0;

  const headerActions =
    pendingInFlight > 0 || canCreateProduct ? (
      <>
        {pendingInFlight > 0 ? (
          <OpsActionButton variant="soft" href="/dashboard/orders">
            {pendingInFlight.toLocaleString("es-CO")} en curso
          </OpsActionButton>
        ) : null}
        {canCreateProduct ? (
          <OpsActionButton variant="primary" href="/dashboard/inventory/nuevo">
            <PackagePlus className="size-3.5" aria-hidden />
            Nuevo producto
          </OpsActionButton>
        ) : null}
      </>
    ) : undefined;

  if (catalog.totalProducts === 0 && !orders?.available) {
    return (
      <div className="space-y-4">
        <OpsPageHeader
          title="Resumen"
          description={`Hola, ${actor.displayName ?? "equipo"}.`}
          actions={headerActions}
        />
        {denied ? (
          <p className="rounded-[var(--ops-radius-md)] border border-[var(--ops-warning)]/40 bg-[var(--ops-warning-subtle)] px-4 py-3 text-sm text-[var(--ops-warning)]">
            No tenés permiso para acceder a esa sección ({denied}).
          </p>
        ) : null}
        <OpsEmpty
          title="Sin datos operativos"
          description="Conectá la base y cargá el catálogo para ver el resumen."
        />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <OpsPageHeader
        title="Resumen"
        description={`Hola, ${actor.displayName ?? "equipo"}. Lo que pide atención hoy, con números reales.`}
        actions={headerActions}
      />
      {denied ? (
        <p className="rounded-[var(--ops-radius-md)] border border-[var(--ops-warning)]/40 bg-[var(--ops-warning-subtle)] px-4 py-3 text-sm text-[var(--ops-warning)]">
          No tenés permiso para acceder a esa sección ({denied}).
        </p>
      ) : null}
      <ResumenWorkspace
        catalog={catalog}
        orders={orders}
        conversations={conversations}
        aiUsage={aiUsage}
        metrics={metrics}
        cartStats={cartStats}
      />
    </div>
  );
}
