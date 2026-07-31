import Link from "next/link";
import { BarChart3, PackageSearch, ShieldAlert } from "lucide-react";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { EmptyState } from "@/components/shared/EmptyState";
import { AdminStatsCards } from "@/components/dashboard/AdminStatsCards";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { InventoryTable } from "@/components/dashboard/InventoryTable";
import { OrdersTable } from "@/components/dashboard/OrdersTable";
import { requirePermission } from "@/lib/auth/authorize.server";
import { can, isPermission } from "@/lib/auth/permissions";
import { DASHBOARD_VALUE_PROPS, NEEDS_SUPABASE_COPY } from "@/lib/dashboard/copy";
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
      label: "Productos en catálogo",
      value: catalog.totalProducts,
      description: `Fuente activa: ${
        catalog.provider === "supabase" ? "Supabase" : "catálogo semilla"
      }`,
      trend: `${catalog.recommendedCount} marcados como recomendados`,
    },
    {
      label: "Categorías publicadas",
      value: catalog.totalCategories,
      description: "Secciones visibles en la tienda",
      trend:
        catalog.averagePriceCop > 0
          ? `Ticket promedio ${formatMoney(catalog.averagePriceCop)}`
          : undefined,
    },
    {
      label: "Pedidos registrados",
      value: orders?.available ? orders.total : "—",
      description: orders?.available
        ? "Histórico completo en Supabase"
        : "Requiere base operativa conectada",
    },
    {
      label: "Sesiones de asesoría",
      value: conversations?.available ? conversations.totalSessions : "—",
      description: conversations?.available
        ? `${conversations.totalMessages} mensajes registrados`
        : "Requiere base operativa conectada",
    },
  ];

  return (
    <div className="space-y-10">
      <SectionHeader
        badge="Visión del negocio"
        title="Centro de control comercial."
        description="Catálogo, inventario, pedidos y asesorías con datos reales del entorno conectado. Cuando un módulo no tiene fuente disponible, se muestra vacío en lugar de estimado."
      />

      {denied && isPermission(denied) && (
        <p
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-gadget/30 bg-gadget/5 px-4 py-3 text-sm text-gadget"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          Tu rol ({actor.roleLabel}) no incluye el permiso <code>{denied}</code>, así
          que te devolvimos al resumen.
        </p>
      )}

      <div className="lab-card-glow rounded-2xl p-6">
        <div className="mb-4 flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-gadget" />
          <p className="text-sm font-semibold">Qué gana el dueño de la tienda</p>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          {DASHBOARD_VALUE_PROPS.map((item) => (
            <div
              key={item.title}
              className="rounded-xl border border-border/60 bg-background/40 p-4"
            >
              <h3 className="font-semibold">{item.title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>

      <AdminStatsCards metrics={metrics} />

      <div className="grid gap-6 lg:grid-cols-2">
        <DashboardPanel
          title="Distribución del catálogo"
          description="Participación de cada categoría sobre el total publicado."
          action={
            <Link
              href="/dashboard/catalog"
              className="text-sm font-medium text-gadget hover:underline"
            >
              Ver catálogo
            </Link>
          }
        >
          {catalog.byCategory.length === 0 ? (
            <EmptyState
              icon={<PackageSearch className="h-7 w-7" />}
              title="Todavía no hay categorías"
              description="Cargá el catálogo para ver la distribución por categoría."
            />
          ) : (
            <ul className="space-y-3">
              {catalog.byCategory.map((category) => (
                <li key={category.slug}>
                  <div className="mb-1 flex justify-between text-sm">
                    <span>{category.name}</span>
                    <span className="text-muted">
                      {category.count} · {category.share}%
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-surface">
                    <div
                      className="h-full rounded-full bg-electric"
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
            description={`Productos con ${inventory.threshold} unidades disponibles o menos.`}
            action={
              <Link
                href="/dashboard/inventory"
                className="text-sm font-medium text-gadget hover:underline"
              >
                Ver inventario
              </Link>
            }
          >
            {inventory.available ? (
              <InventoryTable rows={inventory.lowStock} emphasizeLow />
            ) : (
              <EmptyState {...NEEDS_SUPABASE_COPY} />
            )}
          </DashboardPanel>
        )}
      </div>

      {orders && (
        <DashboardPanel
          title="Pedidos recientes"
          description="Últimos movimientos registrados en la base operativa."
          action={
            <Link
              href="/dashboard/orders"
              className="text-sm font-medium text-gadget hover:underline"
            >
              Ver pedidos
            </Link>
          }
        >
          {orders.available ? (
            <OrdersTable rows={orders.rows.slice(0, 8)} />
          ) : (
            <EmptyState {...NEEDS_SUPABASE_COPY} />
          )}
        </DashboardPanel>
      )}

      {aiUsage && (
        <DashboardPanel
          title="Consumo de IA (7 días)"
          description="Llamadas al proveedor y costo estimado acumulado."
        >
          {aiUsage.available ? (
            <dl className="grid gap-4 sm:grid-cols-3">
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <dt className="type-kicker text-muted">Llamadas</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">
                  {aiUsage.calls}
                </dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <dt className="type-kicker text-muted">Fallidas</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">
                  {aiUsage.failures}
                </dd>
              </div>
              <div className="rounded-xl border border-border/60 bg-background/40 p-4">
                <dt className="type-kicker text-muted">Costo estimado</dt>
                <dd className="mt-1 text-2xl font-bold tabular-nums">
                  {`USD ${aiUsage.estimatedCostUsd.toFixed(2)}`}
                </dd>
              </div>
            </dl>
          ) : (
            <EmptyState {...NEEDS_SUPABASE_COPY} />
          )}
        </DashboardPanel>
      )}
    </div>
  );
}
