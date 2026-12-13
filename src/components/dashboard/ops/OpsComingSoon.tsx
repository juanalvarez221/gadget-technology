import { Construction } from "lucide-react";
import { OpsPanel } from "./OpsPanel";

interface OpsComingSoonProps {
  title?: string;
  description?: string;
}

export function OpsComingSoon({
  title = "En construcción - Fase 2",
  description = "Esta sección se rediseña en la siguiente fase del panel. La navegación y los permisos siguen activos.",
}: OpsComingSoonProps) {
  return (
    <OpsPanel className="flex min-h-[420px] flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      <div className="inline-flex size-12 items-center justify-center rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]">
        <Construction className="size-6" aria-hidden />
      </div>
      <div className="max-w-md space-y-2">
        <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-[var(--ops-accent)]">
          Fase 2
        </p>
        <h2 className="ops-display text-2xl text-[var(--ops-text-primary)]">
          {title}
        </h2>
        <p className="text-sm leading-relaxed text-[var(--ops-text-secondary)]">
          {description}
        </p>
      </div>
    </OpsPanel>
  );
}
