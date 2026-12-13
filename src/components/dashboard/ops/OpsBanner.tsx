"use client";

import { useState } from "react";
import { AlertCircle, CheckCircle2, Info, TriangleAlert, X } from "lucide-react";
import { cn } from "@/lib/cn";

export interface OpsBannerProps {
  variant: "info" | "success" | "warning" | "danger";
  title: string;
  description?: string;
  dismissible?: boolean;
  className?: string;
}

const STYLES: Record<
  OpsBannerProps["variant"],
  { wrap: string; icon: typeof Info }
> = {
  info: {
    wrap: "border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] text-[var(--ops-text-primary)]",
    icon: Info,
  },
  success: {
    wrap: "border-[var(--ops-success)]/30 bg-[var(--ops-success-subtle)] text-[var(--ops-success)]",
    icon: CheckCircle2,
  },
  warning: {
    wrap: "border-[var(--ops-warning)]/30 bg-[var(--ops-warning-subtle)] text-[var(--ops-warning)]",
    icon: TriangleAlert,
  },
  danger: {
    wrap: "border-[var(--ops-danger)]/30 bg-[var(--ops-danger-subtle)] text-[var(--ops-danger)]",
    icon: AlertCircle,
  },
};

export function OpsBanner({
  variant,
  title,
  description,
  dismissible,
  className,
}: OpsBannerProps) {
  const [open, setOpen] = useState(true);
  if (!open) return null;

  const { wrap, icon: Icon } = STYLES[variant];

  return (
    <div
      role="alert"
      className={cn(
        "flex gap-3 rounded-[var(--ops-radius-md)] border px-4 py-3",
        wrap,
        className
      )}
    >
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium text-[var(--ops-text-primary)]">{title}</p>
        {description ? (
          <p className="mt-0.5 text-sm text-[var(--ops-text-secondary)]">{description}</p>
        ) : null}
      </div>
      {dismissible ? (
        <button
          type="button"
          aria-label="Cerrar"
          onClick={() => setOpen(false)}
          className="shrink-0 rounded p-1 text-[var(--ops-text-tertiary)] transition-colors hover:text-[var(--ops-text-primary)]"
        >
          <X className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
