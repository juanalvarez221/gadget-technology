import { cn } from "@/lib/cn";

export interface OpsPanelProps {
  title?: string;
  description?: string;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}

export function OpsPanel({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: OpsPanelProps) {
  return (
    <section
      className={cn(
        "rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-surface)]",
        className
      )}
    >
      {title || action ? (
        <header className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--ops-border)] px-4 py-2.5">
          <div className="min-w-0">
            {title ? (
              <h2 className="ops-display text-base font-semibold tracking-tight text-[var(--ops-text-primary)]">
                {title}
              </h2>
            ) : null}
            {description ? (
              <p className="mt-0.5 text-xs text-[var(--ops-text-secondary)]">
                {description}
              </p>
            ) : null}
          </div>
          {action ? <div className="shrink-0">{action}</div> : null}
        </header>
      ) : null}
      <div className={cn("p-4", bodyClassName)}>{children}</div>
    </section>
  );
}
