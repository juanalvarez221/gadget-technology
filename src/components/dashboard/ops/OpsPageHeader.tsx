import { cn } from "@/lib/cn";

export interface OpsPageHeaderProps {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  /** @deprecated Topbar ya muestra la sección; se ignora para reducir ruido. */
  breadcrumb?: { label: string; href?: string }[];
}

export function OpsPageHeader({
  title,
  description,
  actions,
}: OpsPageHeaderProps) {
  return (
    <header className="mb-4 flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h1 className="ops-display text-2xl font-bold leading-tight tracking-[-0.02em] text-[var(--ops-text-primary)]">
          {title}
        </h1>
        {description ? (
          <p className="mt-0.5 max-w-2xl text-sm leading-snug text-[var(--ops-text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {actions ? (
        <div className={cn("flex shrink-0 flex-wrap items-center gap-2")}>
          {actions}
        </div>
      ) : null}
    </header>
  );
}
