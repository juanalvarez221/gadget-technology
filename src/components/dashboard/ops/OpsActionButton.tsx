import Link from "next/link";
import { cn } from "@/lib/cn";

type OpsActionVariant = "primary" | "ghost" | "soft";

const VARIANT: Record<OpsActionVariant, string> = {
  primary:
    "bg-[var(--ops-accent)] text-[#080809] font-bold hover:opacity-90 border border-transparent",
  ghost:
    "bg-transparent border border-[var(--ops-border)] text-[var(--ops-text-primary)] hover:bg-[var(--ops-row-hover)] hover:border-[var(--ops-border-hover)]",
  soft: "bg-[var(--ops-accent-subtle)] border border-[var(--ops-accent)]/25 text-[var(--ops-accent)] hover:border-[var(--ops-accent)]/50",
};

export interface OpsActionButtonProps
  extends Omit<React.ButtonHTMLAttributes<HTMLButtonElement>, "onClick"> {
  variant?: OpsActionVariant;
  size?: "sm" | "md";
  href?: string;
  target?: React.HTMLAttributeAnchorTarget;
  rel?: string;
  onClick?: React.MouseEventHandler<HTMLButtonElement | HTMLAnchorElement>;
}

/**
 * Acción operativa: primaria (amarillo), ghost (borde) o soft (acento sutil).
 * Una sola familia de botones en todo el panel.
 */
export function OpsActionButton({
  variant = "ghost",
  size = "sm",
  href,
  target,
  rel,
  className,
  children,
  type = "button",
  onClick,
  ...props
}: OpsActionButtonProps) {
  const classes = cn(
    "inline-flex items-center justify-center gap-1.5 rounded px-3 font-semibold uppercase tracking-[0.05em] transition-colors duration-150 disabled:pointer-events-none disabled:opacity-40",
    size === "sm" ? "h-8 text-[11px]" : "h-9 text-xs px-4",
    VARIANT[variant],
    className
  );

  if (href) {
    return (
      <Link
        href={href}
        className={classes}
        onClick={onClick}
        target={target}
        rel={rel}
      >
        {children}
      </Link>
    );
  }

  return (
    <button type={type} className={classes} onClick={onClick} {...props}>
      {children}
    </button>
  );
}
