import type { MetricsSnapshot } from "@/lib/dashboard/queries.server";
import { DashboardPanel } from "@/components/dashboard/DashboardPanel";
import { formatMoney } from "@/lib/formatMoney";

function formatDwell(ms: number): string {
  if (ms < 1000) return `${ms} ms`;
  const sec = Math.round(ms / 1000);
  if (sec < 60) return `${sec} s`;
  const min = Math.floor(sec / 60);
  const rem = sec % 60;
  return rem === 0 ? `${min} min` : `${min} min ${rem} s`;
}

interface MetricsOverviewProps {
  snapshot: MetricsSnapshot;
}

export function MetricsOverview({ snapshot }: MetricsOverviewProps) {
  const { totals, topProducts, funnel, rangeDays } = snapshot;

  return (
    <div className="space-y-8">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        {[
          { label: "Vistas PDP", value: totals.views.toLocaleString("es-CO") },
          { label: "Sesiones", value: totals.sessions.toLocaleString("es-CO") },
          { label: "Dwell medio", value: formatDwell(totals.avgDwellMs) },
          { label: "Add to cart", value: totals.addToCarts.toLocaleString("es-CO") },
          { label: "Pedidos pagados", value: totals.ordersPaid.toLocaleString("es-CO") },
          { label: "Ingresos", value: formatMoney(totals.revenueCop) },
        ].map((card) => (
          <div
            key={card.label}
            className="rounded-xl border border-border/60 bg-surface/40 px-4 py-3"
          >
            <p className="type-kicker text-muted">{card.label}</p>
            <p className="mt-1 text-xl font-semibold tracking-tight">{card.value}</p>
          </div>
        ))}
      </div>

      <DashboardPanel
        title="Productos con más atención"
        description={`Agregado ${rangeDays} días · ordenado por vistas PDP.`}
      >
        {topProducts.length === 0 ? (
          <p className="text-sm text-muted">
            Todavía no hay engagement agregado. El cron ETL materializa la capa gold.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="border-b border-border/60 text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Producto</th>
                  <th className="py-2 pr-3 font-medium">Vistas</th>
                  <th className="py-2 pr-3 font-medium">Sesiones</th>
                  <th className="py-2 pr-3 font-medium">Dwell</th>
                  <th className="py-2 pr-3 font-medium">ATC</th>
                  <th className="py-2 pr-3 font-medium">Unidades</th>
                  <th className="py-2 font-medium">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                {topProducts.map((row) => (
                  <tr key={row.productSlug} className="border-b border-border/40">
                    <td className="py-2.5 pr-3 font-medium">{row.productSlug}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.views}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.uniqueSessions}</td>
                    <td className="py-2.5 pr-3 tabular-nums">
                      {formatDwell(row.avgDwellMs)}
                    </td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.addToCarts}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.unitsSold}</td>
                    <td className="py-2.5 tabular-nums">{formatMoney(row.revenueCop)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardPanel>

      <DashboardPanel
        title="Funnel diario"
        description="Vistas → carrito → checkout → pago. Capa gold `site_funnel_daily`."
      >
        {funnel.length === 0 ? (
          <p className="text-sm text-muted">Sin filas de funnel en el rango.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-border/60 text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Día</th>
                  <th className="py-2 pr-3 font-medium">Vistas</th>
                  <th className="py-2 pr-3 font-medium">Sesiones</th>
                  <th className="py-2 pr-3 font-medium">ATC</th>
                  <th className="py-2 pr-3 font-medium">Checkout</th>
                  <th className="py-2 pr-3 font-medium">Pagados</th>
                  <th className="py-2 font-medium">Ingresos</th>
                </tr>
              </thead>
              <tbody>
                {funnel.map((row) => (
                  <tr key={row.day} className="border-b border-border/40">
                    <td className="py-2.5 pr-3 font-medium tabular-nums">{row.day}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.productViews}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.uniqueSessions}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.addToCarts}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.checkoutStarts}</td>
                    <td className="py-2.5 pr-3 tabular-nums">{row.ordersPaid}</td>
                    <td className="py-2.5 tabular-nums">{formatMoney(row.revenueCop)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </DashboardPanel>
    </div>
  );
}
