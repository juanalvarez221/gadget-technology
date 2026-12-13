import { formatMoney } from "@/lib/formatMoney";
import type { FunnelDayRow } from "@/lib/dashboard/queries.server";
import { cn } from "@/lib/cn";

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

function niceMax(value: number): number {
  if (value <= 0) return 1;
  const exp = Math.floor(Math.log10(value));
  const base = 10 ** exp;
  const scaled = value / base;
  const nice = scaled <= 1 ? 1 : scaled <= 2 ? 2 : scaled <= 5 ? 5 : 10;
  return nice * base;
}

function formatAxis(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(n >= 10_000 ? 0 : 1)}k`;
  return String(Math.round(n));
}

function formatDayLabel(day: string): string {
  const d = new Date(`${day}T12:00:00`);
  if (Number.isNaN(d.getTime())) return day.slice(5);
  return new Intl.DateTimeFormat("es-CO", { day: "2-digit", month: "short" }).format(d);
}

/** Línea + área dual (vistas PDP vs pedidos pagados) con ejes y grilla. */
export function DualTrendChart({ days }: { days: FunnelDayRow[] }) {
  const w = 720;
  const h = 280;
  const pad = { top: 16, right: 48, bottom: 36, left: 44 };
  const innerW = w - pad.left - pad.right;
  const innerH = h - pad.top - pad.bottom;

  const views = days.map((d) => d.productViews);
  const paid = days.map((d) => d.ordersPaid);
  const maxViews = niceMax(Math.max(...views, 1));
  const maxPaid = niceMax(Math.max(...paid, 1));

  function xAt(i: number): number {
    if (days.length <= 1) return pad.left + innerW / 2;
    return pad.left + (i / (days.length - 1)) * innerW;
  }

  function yViews(v: number): number {
    return pad.top + innerH - (v / maxViews) * innerH;
  }

  function yPaid(v: number): number {
    return pad.top + innerH - (v / maxPaid) * innerH;
  }

  function linePath(
    series: number[],
    yFn: (v: number) => number
  ): string {
    return series
      .map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yFn(v).toFixed(1)}`)
      .join(" ");
  }

  function areaPath(
    series: number[],
    yFn: (v: number) => number
  ): string {
    if (series.length === 0) return "";
    const top = series
      .map((v, i) => `${i === 0 ? "M" : "L"}${xAt(i).toFixed(1)},${yFn(v).toFixed(1)}`)
      .join(" ");
    const lastX = xAt(series.length - 1);
    const firstX = xAt(0);
    const base = pad.top + innerH;
    return `${top} L${lastX.toFixed(1)},${base} L${firstX.toFixed(1)},${base} Z`;
  }

  const gridLines = 4;
  const tickIndexes =
    days.length <= 7
      ? days.map((_, i) => i)
      : [0, Math.floor((days.length - 1) / 2), days.length - 1].filter(
          (v, i, arr) => arr.indexOf(v) === i
        );

  const totalViews = views.reduce((a, b) => a + b, 0);
  const totalPaid = paid.reduce((a, b) => a + b, 0);
  const conv =
    totalViews > 0 ? ((totalPaid / totalViews) * 100).toFixed(1) : "0.0";

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
        <div className="flex flex-wrap gap-4 text-[11px] text-[var(--ops-text-secondary)]">
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[#8a8a96]" />
            Vistas PDP
            <span className="ops-mono text-[var(--ops-text-primary)]">
              {totalViews.toLocaleString("es-CO")}
            </span>
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full bg-[var(--ops-accent)]" />
            Pagados
            <span className="ops-mono text-[var(--ops-text-primary)]">
              {totalPaid.toLocaleString("es-CO")}
            </span>
          </span>
        </div>
        <p className="ops-mono text-[11px] text-[var(--ops-text-tertiary)]">
          Conv. PDP→pago {conv}%
        </p>
      </div>

      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-[260px] w-full"
        role="img"
        aria-label="Tendencia diaria: vistas PDP y pedidos pagados"
      >
        <defs>
          <linearGradient id="resumen-views-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#8a8a96" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#8a8a96" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="resumen-paid-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FF7800" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#FF7800" stopOpacity="0" />
          </linearGradient>
        </defs>

        {Array.from({ length: gridLines + 1 }).map((_, i) => {
          const y = pad.top + (innerH / gridLines) * i;
          const value = maxViews - (maxViews / gridLines) * i;
          return (
            <g key={`g-${i}`}>
              <line
                x1={pad.left}
                x2={pad.left + innerW}
                y1={y}
                y2={y}
                stroke="#1f1f23"
                strokeWidth="1"
              />
              <text
                x={pad.left - 8}
                y={y + 3}
                textAnchor="end"
                className="fill-[var(--ops-text-tertiary)]"
                style={{ fontSize: 10, fontFamily: "var(--ops-font-mono)" }}
              >
                {formatAxis(value)}
              </text>
            </g>
          );
        })}

        {/* Eje derecho: pedidos */}
        {Array.from({ length: gridLines + 1 }).map((_, i) => {
          const y = pad.top + (innerH / gridLines) * i;
          const value = maxPaid - (maxPaid / gridLines) * i;
          return (
            <text
              key={`r-${i}`}
              x={pad.left + innerW + 8}
              y={y + 3}
              textAnchor="start"
              className="fill-[var(--ops-accent)]"
              style={{ fontSize: 10, fontFamily: "var(--ops-font-mono)", opacity: 0.7 }}
            >
              {formatAxis(value)}
            </text>
          );
        })}

        <path d={areaPath(views, yViews)} fill="url(#resumen-views-fill)" />
        <path d={areaPath(paid, yPaid)} fill="url(#resumen-paid-fill)" />
        <path
          data-ops-line
          d={linePath(views, yViews)}
          fill="none"
          stroke="#8a8a96"
          strokeWidth="2"
          strokeLinejoin="round"
          strokeLinecap="round"
        />
        <path
          data-ops-line
          d={linePath(paid, yPaid)}
          fill="none"
          stroke="var(--ops-accent)"
          strokeWidth="2.25"
          strokeLinejoin="round"
          strokeLinecap="round"
        />

        {days.map((d, i) => (
          <circle
            key={`pv-${d.day}`}
            cx={xAt(i)}
            cy={yViews(d.productViews)}
            r={days.length > 20 ? 0 : 2.5}
            fill="#8a8a96"
          />
        ))}
        {days.map((d, i) => (
          <circle
            key={`pd-${d.day}`}
            cx={xAt(i)}
            cy={yPaid(d.ordersPaid)}
            r={days.length > 20 ? 0 : 2.5}
            fill="var(--ops-accent)"
          />
        ))}

        {tickIndexes.map((i) => (
          <text
            key={`t-${i}`}
            x={xAt(i)}
            y={h - 12}
            textAnchor="middle"
            className="fill-[var(--ops-text-tertiary)]"
            style={{ fontSize: 10, fontFamily: "var(--ops-font-mono)" }}
          >
            {formatDayLabel(days[i]!.day)}
          </text>
        ))}
      </svg>
    </div>
  );
}

/** Funnel horizontal objetivo: etapas con valor y % vs etapa previa. */
export function ConversionFunnelChart({
  stages,
}: {
  stages: Array<{ label: string; value: number }>;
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
        const width = clamp(Math.round((stage.value / max) * 100), 4, 100);
        return (
          <li key={stage.label}>
            <div className="mb-1 flex items-baseline justify-between gap-2 text-xs">
              <span className="text-[var(--ops-text-primary)]">{stage.label}</span>
              <span className="ops-mono text-[var(--ops-text-secondary)]">
                {stage.value.toLocaleString("es-CO")}
                {rate !== null ? (
                  <span className="ml-2 text-[var(--ops-text-tertiary)]">{rate}%</span>
                ) : null}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-sm bg-[var(--gt-bg)]">
              <div
                data-ops-bar
                className={cn(
                  "h-full origin-left rounded-sm",
                  i === stages.length - 1
                    ? "bg-[var(--ops-accent)]"
                    : "bg-[#6b6b78]"
                )}
                style={{ width: `${width}%` }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Barras horizontales de catálogo / stock. solo datos reales. */
export function ShareBarsChart({
  rows,
  valueSuffix = "",
}: {
  rows: Array<{ id: string; label: string; value: number; share: number }>;
  valueSuffix?: string;
}) {
  if (rows.length === 0) return null;
  return (
    <ul className="space-y-2.5">
      {rows.map((row) => (
        <li key={row.id}>
          <div className="mb-1 flex justify-between gap-2 text-xs">
            <span className="truncate text-[var(--ops-text-primary)]">{row.label}</span>
            <span className="ops-mono shrink-0 text-[var(--ops-text-secondary)]">
              {row.value.toLocaleString("es-CO")}
              {valueSuffix} · {row.share}%
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-sm bg-[var(--gt-bg)]">
            <div
              data-ops-bar
              className="h-full origin-left rounded-sm bg-[#8a8a96]"
              style={{ width: `${clamp(row.share, 0, 100)}%` }}
            />
          </div>
        </li>
      ))}
    </ul>
  );
}

/** Mini barras de ingresos COP diarios. */
export function RevenueBarsChart({ days }: { days: FunnelDayRow[] }) {
  const values = days.map((d) => d.revenueCop);
  const max = niceMax(Math.max(...values, 1));
  const total = values.reduce((a, b) => a + b, 0);
  const w = 320;
  const h = 120;
  const pad = { top: 8, right: 8, bottom: 24, left: 8 };
  const barGap = days.length > 20 ? 1 : 2;
  const innerW = w - pad.left - pad.right;
  const barW = Math.max(2, (innerW - barGap * (days.length - 1)) / days.length);

  return (
    <div>
      <div className="mb-2 flex items-baseline justify-between gap-2">
        <span className="text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ops-text-secondary)]">
          Ingresos COP / día
        </span>
        <span className="ops-mono text-xs text-[var(--ops-text-primary)]">
          {formatMoney(total)}
        </span>
      </div>
      <svg
        viewBox={`0 0 ${w} ${h}`}
        className="h-[120px] w-full"
        role="img"
        aria-label="Ingresos COP por día"
      >
        {days.map((d, i) => {
          const bh = (d.revenueCop / max) * (h - pad.top - pad.bottom);
          const x = pad.left + i * (barW + barGap);
          const y = h - pad.bottom - bh;
          return (
            <rect
              key={d.day}
              x={x}
              y={y}
              width={barW}
              height={Math.max(bh, d.revenueCop > 0 ? 1 : 0)}
              fill="var(--ops-accent)"
              opacity={0.85}
              rx="1"
            />
          );
        })}
        {[0, days.length - 1].filter((i) => i >= 0 && days[i]).map((i) => (
          <text
            key={`lbl-${i}`}
            x={pad.left + i * (barW + barGap) + barW / 2}
            y={h - 6}
            textAnchor="middle"
            className="fill-[var(--ops-text-tertiary)]"
            style={{ fontSize: 9, fontFamily: "var(--ops-font-mono)" }}
          >
            {formatDayLabel(days[i]!.day)}
          </text>
        ))}
      </svg>
    </div>
  );
}
