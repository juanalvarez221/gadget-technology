import { OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { MetricsOverview } from "@/components/dashboard/MetricsOverview";
import { requirePermission } from "@/lib/auth/authorize.server";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import { getMetricsSnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Métricas | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardMetricsPage() {
  await requirePermission("metrics:read", "/dashboard/metrics");
  const metrics = await getMetricsSnapshot(14);

  if (!metrics.available) {
    return (
      <div>
        <OpsPageHeader
          title="Métricas"
          description="Vistas, tiempo y pedidos reales de 14 días. Solo visitas con consentimiento."
        />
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
        title="Métricas"
        description="Vistas, tiempo y pedidos reales de 14 días. Solo visitas con consentimiento."
      />
      <MetricsOverview snapshot={metrics} />
    </div>
  );
}
