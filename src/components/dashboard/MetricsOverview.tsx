"use client";

import { useMemo } from "react";
import Link from "next/link";
import {
  OpsEmpty,
  OpsMetricCard,
  OpsPanel,
  OpsStagger,
  OpsTanStackTable,
  type OpsTanStackColumnDef,
} from "@/components/dashboard/ops";
import type {
  MetricInsight,
  MetricsSnapshot,
  PageEngagementRow,
  ProductEngagementRow,
} from "@/lib/dashboard/queries.server";
import {
  formatDeltaPct,
  formatDwell,
} from "@/lib/dashboard/metricsFormat";
import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";

function Sparkline({
  values,
  label,
}: {
  values: number[];
  label: string;
}) {
  const w = 120;
  const h = 36;
  const max = Math.max(...values, 1);
  const points = values
    .map((v, i) => {
      const x = values.length === 1 ? w / 2 : (i / (values.length - 1)) * w;
      const y = h - (v / max) * (h - 4) - 2;
      return `${x},${y}`;
    })
    .join(" ");

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="h-9 w-full max-w-[140px]"
      role="img"
      aria-label={label}
    >
      <polyline
        data-ops-line
        fill="none"
        stroke="var(--ops-accent)"
        strokeWidth="1.5"
        strokeLinejoin="round"
        strokeLinecap="round"
        points={points}
        opacity={0.85}
      />
    </svg>
  );
}

function FunnelBars({
  stages,
}: {
  stages: { label: string; value: number }[];
}) {
  const max = Math.max(...stages.map((s) => s.value), 1);
  return (
    <ul className="space-y-3">
      {stages.map((stage, i) => {
        const prev = i === 0 ? null : stages[i - 1];
        const rate =
          prev && prev.value > 0
            ? Math.round((stage.value / prev.value) * 100)
            : null;
        const width = Math.max(4, Math.round((stage.value / max) * 100));
        return (
          <li key={stage.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span>{stage.label}</span>
              <span className="ops-mono text-[var(--ops-text-secondary)]">
                {stage.value.toLocaleString("es-CO")}
                {rate !== null ? (
                  <span className="ml-2 text-[var(--ops-text-tertiary)]">
                    {rate}%
                  </span>
                ) : null}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-[var(--ops-bg)]">
              <div
                data-ops-bar
                className={
                  i === stages.length - 1
                    ? "h-full origin-left rounded-full bg-[var(--ops-accent)]"
                    : "h-full origin-left rounded-full bg-[var(--ops-text-secondary)]"
                }
                style={{ width: `${width}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function InsightTone({ tone }: { tone: MetricInsight["tone"] }) {
  const className =
    tone === "up"
      ? "bg-[var(--ops-success)]"
      : tone === "down" || tone === "warn"
        ? "bg-[var(--ops-danger)]"
        : "bg-[var(--ops-accent)]";
  return <span className={cn("mt-1 size-1.5 shrink-0 rounded-full", className)} />;
}

function InsightsList({ insights }: { insights: MetricInsight[] }) {
  if (insights.length === 0) return null;
  return (
    <ul className="grid gap-3 lg:grid-cols-2">
      {insights.map((insight) => (
        <li
          key={insight.id}
          data-ops-stagger
          className="flex gap-2.5 rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)] px-3 py-2.5"
        >
          <InsightTone tone={insight.tone} />
          <div className="min-w-0">
            <p className="text-sm font-medium tracking-tight text-[var(--ops-text-primary)]">
              {insight.title}
            </p>
            <p className="mt-0.5 text-xs leading-relaxed text-[var(--ops-text-secondary)]">
              {insight.detail}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

function DeltaCell({ delta }: { delta: number | null }) {
  const label = formatDeltaPct(delta);
  if (!label) {
    return <span className="ops-mono text-[var(--ops-text-tertiary)]">·</span>;
  }
  return (
    <span
      className={cn(
        "ops-mono",
        (delta ?? 0) > 0
          ? "text-[var(--ops-success)]"
          : (delta ?? 0) < 0
            ? "text-[var(--ops-danger)]"
            : "text-[var(--ops-text-tertiary)]"
      )}
    >
      {label}
    </span>
  );
}

interface MetricsOverviewProps {
  snapshot: MetricsSnapshot;
}

export function MetricsOverview({ snapshot }: MetricsOverviewProps) {
  const { totals, topProducts, topPages, insights, funnel, rangeDays } = snapshot;

  const viewsSeries = funnel.map((d) => d.productViews);
  const dwellSeries = funnel.map((d) => d.avgDwellMs);
  const paidSeries = funnel.map((d) => d.ordersPaid);

  const funnelStages = [
    { label: "Vistas de ficha", value: totals.views },
    { label: "Al carrito", value: totals.addToCarts },
    { label: "Pedidos pagados", value: totals.ordersPaid },
  ];

  const productColumns = useMemo<OpsTanStackColumnDef<ProductEngagementRow>[]>(
    () => [
      {
        id: "name",
        header: "Producto",
        cell: ({ row }) => (
          <Link
            href={`/dashboard/inventory/${row.original.productSlug}`}
            className="font-medium text-[var(--ops-text-primary)] hover:text-[var(--ops-accent)]"
            title={row.original.productSlug}
          >
            {row.original.productName}
          </Link>
        ),
      },
      {
        id: "views",
        header: "Vistas",
        cell: ({ row }) => (
          <span className="ops-mono">{row.original.views.toLocaleString("es-CO")}</span>
        ),
      },
      {
        id: "delta",
        header: "Tendencia",
        cell: ({ row }) => <DeltaCell delta={row.original.viewsDeltaPct} />,
      },
      {
        id: "dwell",
        header: "Tiempo",
        cell: ({ row }) => (
          <span className="ops-mono">{formatDwell(row.original.avgDwellMs)}</span>
        ),
      },
      {
        id: "sessions",
        header: "Sesiones",
        cell: ({ row }) => (
          <span className="ops-mono">
            {row.original.uniqueSessions.toLocaleString("es-CO")}
          </span>
        ),
      },
      {
        id: "atc",
        header: "Carrito",
        cell: ({ row }) => (
          <span className="ops-mono">{row.original.addToCarts}</span>
        ),
      },
      {
        id: "sold",
        header: "Unidades",
        cell: ({ row }) => (
          <span className="ops-mono">{row.original.unitsSold}</span>
        ),
      },
      {
        id: "revenue",
        header: "Ingresos",
        cell: ({ row }) => (
          <span className="ops-mono">{formatMoney(row.original.revenueCop)}</span>
        ),
      },
    ],
    []
  );

  const pageColumns = useMemo<OpsTanStackColumnDef<PageEngagementRow>[]>(
    () => [
      {
        id: "label",
        header: "Pestaña",
        cell: ({ row }) => (
          <span className="font-medium" title={row.original.path}>
            {row.original.label}
          </span>
        ),
      },
      {
        id: "views",
        header: "Vistas",
        cell: ({ row }) => (
          <span className="ops-mono">{row.original.views.toLocaleString("es-CO")}</span>
        ),
      },
      {
        id: "delta",
        header: "Tendencia",
        cell: ({ row }) => <DeltaCell delta={row.original.viewsDeltaPct} />,
      },
      {
        id: "dwell",
        header: "Tiempo medio",
        cell: ({ row }) => (
          <span className="ops-mono">{formatDwell(row.original.avgDwellMs)}</span>
        ),
      },
      {
        id: "sessions",
        header: "Sesiones",
        cell: ({ row }) => (
          <span className="ops-mono">
            {row.original.uniqueSessions.toLocaleString("es-CO")}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <OpsStagger className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <div data-ops-stagger>
          <OpsMetricCard
            label="Vistas de ficha"
            value={totals.views.toLocaleString("es-CO")}
            deltaPct={totals.viewsDeltaPct}
            hint="Aperturas de ficha de producto, solo con consentimiento de analítica."
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Vistas de pestaña"
            value={totals.pageViews.toLocaleString("es-CO")}
            hint="Visitas a páginas de la tienda (inicio, vitrina, Inspector). No incluye fichas."
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Sesiones"
            value={totals.sessions.toLocaleString("es-CO")}
            hint="Visitantes distintos con analítica aceptada en el periodo."
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Tiempo en ficha"
            value={formatDwell(totals.avgDwellMs)}
            deltaPct={totals.dwellDeltaPct}
            hint="Tiempo medio con una ficha abierta."
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Pedidos pagados"
            value={totals.ordersPaid.toLocaleString("es-CO")}
            deltaPct={totals.ordersDeltaPct}
            hint="Órdenes confirmadas o posteriores. No usa el pixel de checkout."
          />
        </div>
        <div data-ops-stagger>
          <OpsMetricCard
            label="Ingresos COP"
            value={formatMoney(totals.revenueCop)}
            hint="Suma de subtotales de esas órdenes pagadas."
          />
        </div>
      </div>

      {insights.length > 0 ? (
        <OpsPanel
          title="Qué está pasando"
          description={`Lectura automática de estos ${rangeDays} días frente a los ${rangeDays} anteriores.`}
        >
          <InsightsList insights={insights} />
        </OpsPanel>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <OpsPanel
          title="Tendencia diaria"
          description={`Últimos ${rangeDays} días · Bogotá`}
        >
          {funnel.length === 0 ? (
            <OpsEmpty
              title="Sin serie diaria"
              description="Todavía no hay eventos de analítica en el periodo."
            />
          ) : (
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-[var(--ops-text-secondary)]">
                  Fichas
                </span>
                <Sparkline values={viewsSeries} label="Tendencia vistas de ficha" />
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-[var(--ops-text-secondary)]">
                  Tiempo en ficha
                </span>
                <Sparkline values={dwellSeries} label="Tendencia tiempo medio" />
              </div>
              <div className="flex items-center justify-between gap-4">
                <span className="text-sm text-[var(--ops-text-secondary)]">
                  Pagados
                </span>
                <Sparkline values={paidSeries} label="Tendencia pedidos pagados" />
              </div>
            </div>
          )}
        </OpsPanel>

        <OpsPanel
          title="Funnel de conversión"
          description="Porcentaje = conversión respecto a la etapa anterior."
        >
          <FunnelBars stages={funnelStages} />
          <p className="mt-4 ops-mono text-xs text-[var(--ops-text-tertiary)]">
            Tiempo medio en pestaña: {formatDwell(totals.avgPageDwellMs)}
          </p>
        </OpsPanel>
      </div>

      <OpsPanel
        title="Productos más vistos"
        description={`Vistas de ficha, tiempo y tendencia vs los ${rangeDays} días anteriores.`}
      >
        {topProducts.length === 0 ? (
          <OpsEmpty
            title="Sin vistas de ficha"
            description="Cuando alguien acepte analítica y abra un producto, aparece aquí."
          />
        ) : (
          <OpsTanStackTable
            columns={productColumns}
            data={[...topProducts]}
            getRowId={(row) => row.productSlug}
            searchable
            searchPlaceholder="Buscar producto…"
          />
        )}
      </OpsPanel>

      <OpsPanel
        title="Tiempo por pestaña"
        description="Páginas de la tienda, sin fichas de producto (esas van arriba)."
      >
        {topPages.length === 0 ? (
          <OpsEmpty
            title="Sin vistas de pestaña"
            description="Inicio, vitrina, Inspector y checkout se cuentan aquí."
          />
        ) : (
          <OpsTanStackTable
            columns={pageColumns}
            data={[...topPages]}
            getRowId={(row) => row.path}
            searchable
            searchPlaceholder="Buscar pestaña…"
          />
        )}
      </OpsPanel>
    </OpsStagger>
  );
}
