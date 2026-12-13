"use client";

import Link from "next/link";
import { cn } from "@/lib/cn";
import { HintTooltip } from "@/components/ui/HintTooltip";
import { formatDeltaPct } from "@/lib/dashboard/metricsFormat";

export interface OpsMetricCardProps {
  label: string;
  value: string | number;
  href?: string;
  valueClassName?: string;
  active?: boolean;
  onClick?: () => void;
  hint?: string;
  deltaPct?: number | null;
}

const HINT_DELAY_MS = 560;

/** KPI compacto del panel. El hint vive solo en el icono, no en toda la tarjeta. */
export function OpsMetricCard({
  label,
  value,
  href,
  valueClassName,
  active,
  onClick,
  hint,
  deltaPct,
}: OpsMetricCardProps) {
  const interactive = Boolean(href || onClick);
  const deltaLabel = formatDeltaPct(deltaPct);
  const inner = (
    <>
      <span className="mb-1 inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ops-text-secondary)]">
        {label}
        {hint ? (
          <HintTooltip
            hint={hint}
            title={label}
            tone="ops"
            side="top"
            delayDuration={HINT_DELAY_MS}
          />
        ) : null}
      </span>
      <span
        className={cn(
          "ops-mono text-xl font-medium tracking-tight text-[var(--ops-text-primary)]",
          valueClassName
        )}
      >
        {value}
      </span>
      {deltaLabel ? (
        <span
          className={cn(
            "mt-1 ops-mono text-[10px] font-medium",
            (deltaPct ?? 0) > 0
              ? "text-[var(--ops-success)]"
              : (deltaPct ?? 0) < 0
                ? "text-[var(--ops-danger)]"
                : "text-[var(--ops-text-tertiary)]"
          )}
        >
          {deltaLabel} vs ventana previa
        </span>
      ) : null}
    </>
  );

  const className = cn(
    "flex flex-col rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-surface)] px-3.5 py-3 text-left transition-colors duration-150",
    interactive &&
      "hover:border-[var(--ops-border-hover)] hover:bg-[var(--ops-row-hover)]",
    onClick && "cursor-pointer",
    active && "border-[var(--ops-accent)]/55 bg-[var(--ops-accent-subtle)]"
  );

  if (href) {
    return (
      <Link href={href} className={className}>
        {inner}
      </Link>
    );
  }
  if (onClick) {
    return (
      <button type="button" onClick={onClick} className={className}>
        {inner}
      </button>
    );
  }
  return <div className={className}>{inner}</div>;
}
