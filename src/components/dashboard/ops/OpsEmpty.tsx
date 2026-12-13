import Link from "next/link";
import {
  FileQuestion,
  Lock,
  Unplug,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/cn";
import { Button } from "@/components/ui/button";

export interface OpsEmptyProps {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: { label: string; onClick?: () => void; href?: string };
  variant?: "default" | "denied" | "offline";
  className?: string;
}

const VARIANT_ICON: Record<NonNullable<OpsEmptyProps["variant"]>, LucideIcon> = {
  default: FileQuestion,
  denied: Lock,
  offline: Unplug,
};

export function OpsEmpty({
  icon,
  title,
  description,
  action,
  variant = "default",
  className,
}: OpsEmptyProps) {
  const Icon = VARIANT_ICON[variant];

  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center px-6 py-12 text-center",
        className
      )}
      role={variant === "denied" || variant === "offline" ? "status" : undefined}
    >
      <div className="mb-4 flex size-10 items-center justify-center rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] text-[var(--ops-text-tertiary)]">
        {icon ?? <Icon className="size-5" aria-hidden />}
      </div>
      <h3 className="text-sm font-semibold text-[var(--ops-text-primary)]">{title}</h3>
      {description ? (
        <p className="mt-1.5 max-w-sm text-sm text-[var(--ops-text-secondary)]">
          {description}
        </p>
      ) : null}
      {action ? (
        <div className="mt-5">
          {action.href ? (
            <Button asChild size="sm" variant="secondary">
              <Link href={action.href}>{action.label}</Link>
            </Button>
          ) : (
            <Button type="button" size="sm" variant="secondary" onClick={action.onClick}>
              {action.label}
            </Button>
          )}
        </div>
      ) : null}
    </div>
  );
}
