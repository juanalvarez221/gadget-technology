import Link from "next/link";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { AdminStatsCards } from "@/components/dashboard/AdminStatsCards";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { InventoryTable } from "@/components/dashboard/InventoryTable";
import { OrdersTable } from "@/components/dashboard/OrdersTable";
import { requirePermission } from "@/lib/auth/authorize.server";
import { can, isPermission } from "@/lib/auth/permissions";
import { NEEDS_DATABASE_COPY } from "@/lib/dashboard/copy";
import {
  getAiUsageSnapshot,
  getCatalogOverview,
  getConversationsSnapshot,
  getInventorySnapshot,
  getOrdersSnapshot,
} from "@/lib/dashboard/queries.server";
import { formatMoney } from "@/lib/formatMoney";
import type { DashboardMetric } from "@/types/dashboard";

interface DashboardPageProps {
  searchParams: Promise<{ denied?: string }>;
}

export default async function DashboardPage({ searchParams }: DashboardPageProps) {
  const actor = await requirePermission("dashboard:view", "/dashboard");
  const { denied } = await searchParams;

  const [catalog, inventory, orders, conversations, aiUsage] = await Promise.all([
    getCatalogOverview(),
    can(actor.roles, "inventory:read")
      ? getInventorySnapshot()
      : Promise.resolve(null),
    can(actor.roles, "orders:read") ? getOrdersSnapshot() : Promise.resolve(null),
    can(actor.roles, "conversations:read")
      ? getConversationsSnapshot()
      : Promise.resolve(null),
    can(actor.roles, "ai:read") ? getAiUsageSnapshot() : Promise.resolve(null),
  ]);

  const metrics: DashboardMetric[] = [
    {
      label: "Productos",
      value: catalog.totalProducts,
      description:
        catalog.recommendedCount > 0
          ? `${catalog.recommendedCount} recomendados`
          : "En tienda",
    },
    {
      label: "Categorías",
      value: catalog.totalCategories,
      description:
        catalog.averagePriceCop > 0
          ? `Promedio ${formatMoney(catalog.averagePriceCop)}`
          : "En tienda",
    },
    {
      label: "Pedidos",
      value: orders?.available ? orders.total : "—",
      description: orders?.available ? "Registrados" : "Sin datos",
    },
    {
      label: "Asesorías",
      value: conversations?.available ? conversations.totalSessions : "—",
      description: conversations?.available
        ? `${conversations.totalMessages} mensajes`
        : "Sin datos",
    },
  ];

  return (
    <div className="space-y-8">
      <SectionHeader title="Resumen" description={`Hola, ${actor.displayName ?? "equipo"}.`} />

      {denied && isPermission(denied) && (
        <p
          role="alert"
          className="rounded-xl border border-gadget/30 bg-gadget/5 px-4 py-3 text-sm text-gadget"
        >
          Tu rol ({actor.roleLabel}) no puede abrir esa sección.
        </p>
      )}

      <AdminStatsCards metrics={metrics} />

      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardPanel
          title="Por categoría"
          action={
            <Link
              href="/dashboard/catalog"
              className="text-sm font-medium text-gadget hover:underline"
            >
              Catálogo
            </Link>
          }
        >
          {catalog.byCategory.length === 0 ? (
            <EmptyState
              title="Sin categorías"
              description="Cargá el catálogo para ver la distribución."
            />
          ) : (
            <ul className="space-y-3">
              {catalog.byCategory.map((category) => (
                <li key={category.slug}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{category.name}</span>
                    <span className="tabular-nums text-muted">
                      {category.count} · {category.share}%
                    </span>
                  </div>
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-gadget"
                      style={{ width: `${category.share}%` }}
                    />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </DashboardPanel>

        {inventory && (
          <DashboardPanel
            title="Stock bajo"
            action={
              <Link
                href="/dashboard/inventory"
                className="text-sm font-medium text-gadget hover:underline"
              >
                Inventario
              </Link>
            }
          >
            {inventory.available ? (
              <InventoryTable rows={inventory.lowStock} emphasizeLow />
            ) : (
              <EmptyState {...NEEDS_DATABASE_COPY} />
            )}
          </DashboardPanel>
        )}
      </div>

      {orders && (
        <DashboardPanel
          title="Últimos pedidos"
          action={
            <Link
              href="/dashboard/orders"
              className="text-sm font-medium text-gadget hover:underline"
            >
              Ver todos
            </Link>
          }
        >
          {orders.available ? (
            <OrdersTable rows={orders.rows.slice(0, 8)} />
          ) : (
            <EmptyState {...NEEDS_DATABASE_COPY} />
          )}
        </DashboardPanel>
      )}

      {aiUsage && (
        <DashboardPanel title="IA · 7 días">
          {aiUsage.available ? (
            <dl className="grid gap-3 sm:grid-cols-3">
              <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
                <dt className="text-xs text-muted">Llamadas</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">{aiUsage.calls}</dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
                <dt className="text-xs text-muted">Fallidas</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">{aiUsage.failures}</dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
                <dt className="text-xs text-muted">Costo</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">
                  {`USD ${aiUsage.estimatedCostUsd.toFixed(2)}`}
                </dd>
              </div>
            </dl>
          ) : (
            <EmptyState {...NEEDS_DATABASE_COPY} />
          )}
        </DashboardPanel>
      )}
    </div>
  );
}
