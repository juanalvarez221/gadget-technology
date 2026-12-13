import Link from "next/link";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { cn } from "@/lib/cn";

export interface OpsStatProps {
  label: string;
  value: string | number;
  delta?: { value: number; direction: "up" | "down"; isGood?: boolean };
  icon?: React.ReactNode;
  href?: string;
  loading?: boolean;
  className?: string;
}

export function OpsStat({
  label,
  value,
  delta,
  icon,
  href,
  loading,
  className,
}: OpsStatProps) {
  const body = (
    <>
      <div className="flex items-start justify-between gap-2">
        <p className="text-xs font-medium uppercase tracking-[0.08em] text-[var(--ops-text-tertiary)]">
          {label}
        </p>
        {icon ? (
          <span className="text-[var(--ops-text-tertiary)] [&_svg]:size-4">{icon}</span>
        ) : null}
      </div>
      {loading ? (
        <div className="mt-3 h-7 w-20 animate-pulse rounded bg-[var(--ops-border)]" />
      ) : (
        <p className="ops-mono mt-2 text-2xl font-medium tracking-tight text-[var(--ops-text-primary)]">
          {value}
        </p>
      )}
      {delta && !loading ? (
        <p
          className={cn(
            "mt-2 inline-flex items-center gap-0.5 text-xs font-medium",
            (delta.isGood ?? delta.direction === "up")
              ? "text-[var(--ops-success)]"
              : "text-[var(--ops-danger)]"
          )}
        >
          {delta.direction === "up" ? (
            <ArrowUpRight className="size-3.5" aria-hidden />
          ) : (
            <ArrowDownRight className="size-3.5" aria-hidden />
          )}
          {Math.abs(delta.value)}%
        </p>
      ) : null}
    </>
  );

  const shellClass = cn(
    "block rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-surface)] p-[var(--ops-space-4)] transition-[border-color,background-color] duration-150",
    href &&
      "hover:border-[var(--ops-border-hover)] hover:bg-[var(--ops-row-hover)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)]",
    className
  );

  if (href) {
    return (
      <Link href={href} className={shellClass}>
        {body}
      </Link>
    );
  }

  return <div className={shellClass}>{body}</div>;
}
