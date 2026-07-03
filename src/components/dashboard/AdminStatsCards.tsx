import type { DashboardMetric } from "@/types/dashboard";

interface AdminStatsCardsProps {
  metrics: DashboardMetric[];
}

export function AdminStatsCards({ metrics }: AdminStatsCardsProps) {
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {metrics.map((m) => (
        <div key={m.label} className="lab-card rounded-xl p-5 transition hover:border-electric/20">
          <p className="font-mono text-[10px] uppercase tracking-widest text-muted">{m.label}</p>
          <p className="mt-2 text-3xl font-bold tabular-nums">{m.value}</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">{m.description}</p>
          {m.trend && (
            <p className="mt-3 inline-block rounded-md bg-available/10 px-2 py-0.5 text-xs font-medium text-available">
              {m.trend}
            </p>
          )}
        </div>
      ))}
    </div>
  );
}
