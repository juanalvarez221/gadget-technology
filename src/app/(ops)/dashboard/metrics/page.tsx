import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { MetricsOverview } from "@/components/dashboard/MetricsOverview";
import { requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getMetricsSnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Métricas | Operaciones",
  robots: { index: false, follow: false },
};

export default async function DashboardMetricsPage() {
  await requirePermission("metrics:read", "/dashboard/metrics");
  const metrics = await getMetricsSnapshot(14);

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Métricas"
        description="Vistas, interés y pedidos de los últimos 14 días."
      />

      {metrics.available ? (
        <MetricsOverview snapshot={metrics} />
      ) : (
        <DashboardPanel title="Sin actividad">
          <EmptyState {...NEEDS_DATABASE_COPY} />
        </DashboardPanel>
      )}
    </div>
  );
}
