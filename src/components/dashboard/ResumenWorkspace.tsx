"use client";

import Link from "next/link";
import {
  OpsMetricCard,
  OpsPanel,
  OpsStagger,
} from "@/components/dashboard/ops";
import {
  ConversionFunnelChart,
  DualTrendChart,
  RevenueBarsChart,
} from "@/components/dashboard/ResumenCharts";
import { formatMoney } from "@/lib/formatMoney";
import {
  formatDeltaPct,
  formatDwell,
} from "@/lib/dashboard/metricsFormat";
import type {
  AiUsageSnapshot,
  CatalogOverview,
  ConversationsSnapshot,
  MetricInsight,
  MetricsSnapshot,
  OrdersSnapshot,
  PageEngagementRow,
  ProductEngagementRow,
} from "@/lib/dashboard/queries.server";
import { cn } from "@/lib/cn";

export interface AbandonedCartStatsSummary {
  abandoned: number;
  withContact: number;
  estimatedValueCop: number;
}

interface ResumenWorkspaceProps {
  catalog: CatalogOverview;
  orders: OrdersSnapshot | null;
  conversations: ConversationsSnapshot | null;
  aiUsage: AiUsageSnapshot | null;
  metrics: MetricsSnapshot | null;
  cartStats: AbandonedCartStatsSummary | null;
}

function InsightDot({ tone }: { tone: MetricInsight["tone"] }) {
  const className =
    tone === "up"
      ? "bg-[var(--ops-success)]"
      : tone === "down" || tone === "warn"
        ? "bg-[var(--ops-danger)]"
        : "bg-[var(--ops-accent)]";
  return <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", className)} />;
}

function RankList({
  rows,
}: {
  rows: Array<{
    id: string;
    href?: string;
    label: string;
    views: number;
    dwellMs: number;
    deltaPct: number | null;
  }>;
}) {
  const max = Math.max(...rows.map((row) => row.views), 1);
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => {
        const width = Math.max(4, Math.round((row.views / max) * 100));
        const delta = formatDeltaPct(row.deltaPct);
        const content = (
          <>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="truncate font-medium text-[var(--ops-text-primary)]">
                {row.label}
              </span>
              <span className="ops-mono shrink-0 text-[var(--ops-text-secondary)]">
                {row.views.toLocaleString("es-CO")}
                {delta ? (
                  <span
                    className={cn(
                      "ml-2",
                      (row.deltaPct ?? 0) > 0
                        ? "text-[var(--ops-success)]"
                        : (row.deltaPct ?? 0) < 0
                          ? "text-[var(--ops-danger)]"
                          : "text-[var(--ops-text-tertiary)]"
                    )}
                  >
                    {delta}
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-sm bg-[var(--ops-bg)]">
              <div
                data-ops-bar
                className="h-full origin-left rounded-sm bg-[var(--ops-accent)]"
                style={{ width: `${width}%` }}
              />
            </div>
            <p className="mt-1 ops-mono text-[10px] text-[var(--ops-text-tertiary)]">
              {formatDwell(row.dwellMs)} en pantalla
            </p>
          </>
        );
        return (
          <li key={row.id}>
            {row.href ? (
              <Link href={row.href} className="block hover:opacity-90">
                {content}
              </Link>
            ) : (
              content
            )}
          </li>
        );
      })}
    </ul>
  );
}

function productRows(products: ProductEngagementRow[]) {
  return products.slice(0, 6).map((row) => ({
    id: row.productSlug,
    href: `/dashboard/inventory/${row.productSlug}`,
    label: row.productName,
    views: row.views,
    dwellMs: row.avgDwellMs,
    deltaPct: row.viewsDeltaPct,
  }));
}

function pageRows(pages: PageEngagementRow[]) {
  return pages.slice(0, 6).map((row) => ({
    id: row.path,
    label: row.label,
    views: row.views,
    dwellMs: row.avgDwellMs,
    deltaPct: row.viewsDeltaPct,
  }));
}

export function ResumenWorkspace({
  catalog,
  orders,
  conversations,
  aiUsage,
  metrics,
  cartStats,
}: ResumenWorkspaceProps) {
  const pendingOrders =
    orders?.available
      ? orders.byStatus
          .filter((s) =>
            ["pending_payment", "confirmed", "preparing", "shipped"].includes(
              s.status
            )
          )
          .reduce((sum, s) => sum + s.count, 0)
      : null;

  const funnelStages = metrics?.available
    ? [
        { label: "Vistas de ficha", value: metrics.totals.views },
        { label: "Al carrito", value: metrics.totals.addToCarts },
        { label: "Pedidos pagados", value: metrics.totals.ordersPaid },
      ]
    : [];

  return (
    <OpsStagger className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div data-ops-stagger>
          <OpsMetricCard
            label="En curso"
            value={
              pendingOrders !== null
                ? pendingOrders.toLocaleString("es-CO")
                : "—"
            }
            href={orders ? "/dashboard/orders" : undefined}
            hint="Pendientes de pago, preparación o envío."
            valueClassName={
              pendingOrders && pendingOrders > 0
                ? "text-[var(--ops-accent)]"
                : undefined
            }
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Vistas de ficha"
            value={
              metrics?.available
                ? metrics.totals.views.toLocaleString("es-CO")
                : "—"
            }
            href={metrics ? "/dashboard/metrics" : undefined}
            deltaPct={metrics?.totals.viewsDeltaPct}
            hint="Aperturas de producto con consentimiento, últimos 14 días."
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Tiempo en ficha"
            value={
              metrics?.available
                ? formatDwell(metrics.totals.avgDwellMs)
                : "—"
            }
            href={metrics ? "/dashboard/metrics" : undefined}
            deltaPct={metrics?.totals.dwellDeltaPct}
            hint="Tiempo medio con una ficha abierta."
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Pedidos pagados"
            value={
              metrics?.available
                ? metrics.totals.ordersPaid.toLocaleString("es-CO")
                : orders?.available
                  ? orders.total.toLocaleString("es-CO")
                  : "—"
            }
            href={orders ? "/dashboard/orders" : undefined}
            deltaPct={metrics?.totals.ordersDeltaPct}
            hint="Órdenes confirmadas o posteriores en 14 días."
          />
        </div>
      </div>

      {(aiUsage?.available || cartStats) && (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {aiUsage?.available ? (
            <>
              <div data-ops-stagger>
                <OpsMetricCard
                  label="IA · llamadas (7d)"
                  value={aiUsage.calls.toLocaleString("es-CO")}
                  hint="Consultas al motor del Inspector en los últimos 7 días."
                />
              </div>
              <div data-ops-stagger>
                <OpsMetricCard
                  label="IA · fallos"
                  value={aiUsage.failures.toLocaleString("es-CO")}
                  hint="Respuestas que no se pudieron completar. Si sube, revisá el motor."
                  valueClassName={
                    aiUsage.failures > 0
                      ? "text-[var(--ops-danger)]"
                      : undefined
                  }
                />
              </div>
            </>
          ) : null}
          {cartStats ? (
            <>
              <div data-ops-stagger>
                <OpsMetricCard
                  label="Carritos abandonados"
                  value={cartStats.abandoned.toLocaleString("es-CO")}
                  href="/dashboard/carts"
                  hint="Checkouts a medias. Entrá para recuperar la venta."
                />
              </div>
              <div data-ops-stagger>
                <OpsMetricCard
                  label="Valor estimado"
                  value={formatMoney(cartStats.estimatedValueCop)}
                  href="/dashboard/carts"
                  hint="Suma de esos carritos si se cerraran al valor actual."
                />
              </div>
            </>
          ) : null}
        </div>
      )}

      {metrics?.available && metrics.insights.length > 0 ? (
        <OpsPanel
          title="Tendencias"
          description="Lectura de vistas, tiempo y pedidos de 14 días vs la ventana previa."
          action={
            <Link
              href="/dashboard/metrics"
              className="text-xs font-semibold text-[var(--ops-accent)] hover:underline"
            >
              Métricas
            </Link>
          }
        >
          <ul className="grid gap-3 lg:grid-cols-2">
            {metrics.insights.map((insight) => (
              <li
                key={insight.id}
                data-ops-stagger
                className="flex gap-2.5"
              >
                <InsightDot tone={insight.tone} />
                <div className="min-w-0">
                  <p className="text-sm font-medium tracking-tight">
                    {insight.title}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[var(--ops-text-secondary)]">
                    {insight.detail}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </OpsPanel>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-2">
        <OpsPanel
          title="Productos más vistos"
          description={
            metrics?.available
              ? `Fichas con más aperturas · ${metrics.rangeDays} días`
              : "Fichas con más aperturas"
          }
          action={
            <Link
              href="/dashboard/metrics"
              className="text-xs font-semibold text-[var(--ops-accent)] hover:underline"
            >
              Ver tabla
            </Link>
          }
        >
          {metrics?.available && metrics.topProducts.length > 0 ? (
            <RankList rows={productRows(metrics.topProducts)} />
          ) : (
            <p className="text-sm text-[var(--ops-text-secondary)]">
              Todavía no hay vistas de ficha con consentimiento.
            </p>
          )}
        </OpsPanel>

        <OpsPanel
          title="Tiempo por pestaña"
          description="Dónde se quedan en la tienda, sin contar fichas."
        >
          {metrics?.available && metrics.topPages.length > 0 ? (
            <RankList rows={pageRows(metrics.topPages)} />
          ) : (
            <p className="text-sm text-[var(--ops-text-secondary)]">
              Todavía no hay tiempo medido por pestaña.
            </p>
          )}
        </OpsPanel>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        {metrics?.available && funnelStages.length > 0 ? (
          <OpsPanel
            title="Funnel"
            description={`Últimos ${metrics.rangeDays} días · ficha → carrito → pago`}
            action={
              <Link
                href="/dashboard/metrics"
                className="text-xs font-semibold text-[var(--ops-accent)] hover:underline"
              >
                Métricas
              </Link>
            }
          >
            <ConversionFunnelChart stages={funnelStages} />
          </OpsPanel>
        ) : (
          <OpsPanel title="Funnel" description="Conversión real del periodo">
            <p className="text-sm text-[var(--ops-text-secondary)]">
              Sin serie todavía. Las vistas salen de analítica con consentimiento;
              los pedidos, de órdenes pagadas.
            </p>
          </OpsPanel>
        )}

        <OpsPanel
          title="Catálogo"
          description={`${catalog.totalCategories} categorías · ${catalog.totalProducts.toLocaleString("es-CO")} productos · promedio ${formatMoney(catalog.averagePriceCop)}`}
          action={
            <Link
              href="/dashboard/inventory"
              className="text-xs font-semibold text-[var(--ops-accent)] hover:underline"
            >
              Inventario
            </Link>
          }
        >
          <p className="text-sm text-[var(--ops-text-secondary)]">
            {conversations?.available
              ? `${conversations.totalSessions.toLocaleString("es-CO")} asesorías con el Inspector.`
              : "Asesorías del Inspector cuando haya sesiones."}
          </p>
        </OpsPanel>
      </div>

      {metrics?.available && metrics.funnel.length > 0 ? (
        <div className="grid gap-4 lg:grid-cols-[1.4fr_1fr]">
          <OpsPanel
            title="Tendencia"
            description="Vistas de ficha vs pedidos pagados, día a día"
          >
            <DualTrendChart days={metrics.funnel} />
          </OpsPanel>
          <OpsPanel title="Ingresos" description="COP por día, órdenes pagadas">
            <RevenueBarsChart days={metrics.funnel} />
          </OpsPanel>
        </div>
      ) : null}
    </OpsStagger>
  );
}
