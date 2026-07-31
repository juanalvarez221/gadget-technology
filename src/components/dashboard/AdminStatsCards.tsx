import type { DashboardMetric } from "@/types/dashboard";

interface AdminStatsCardsProps {
  metrics: DashboardMetric[];
}

export function AdminStatsCards({ metrics }: AdminStatsCardsProps) {
  return (
    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((m) => (
        <div
          key={m.label}
          className="rounded-xl border border-border/60 bg-background/40 px-4 py-4"
        >
          <p className="text-xs text-muted">{m.label}</p>
          <p className="mt-1 text-3xl font-bold tabular-nums tracking-tight">
            {m.value}
          </p>
          {m.description ? (
            <p className="mt-1 text-xs text-muted">{m.description}</p>
          ) : null}
        </div>
      ))}
    </div>
  );
}
