"use client";

import { cn } from "@/lib/cn";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
  type TooltipTone,
} from "@/components/ui/tooltip";

interface HintTooltipProps {
  hint: string;
  title?: string;
  side?: "top" | "bottom" | "left" | "right";
  align?: "start" | "center" | "end";
  tone?: TooltipTone;
  delayDuration?: number;
  className?: string;
}

const DEFAULT_DELAY_MS = 420;

/**
 * Ayuda opcional. No envuelve controles: solo el distintivo `!`.
 * El tooltip aparece al pasar o al tocar el signo.
 */
export function HintTooltip({
  hint,
  title,
  side = "top",
  align = "center",
  tone = "store",
  delayDuration = DEFAULT_DELAY_MS,
  className,
}: HintTooltipProps) {
  const label = title ? `${title}. ${hint}` : hint;

  return (
    <Tooltip delayDuration={delayDuration}>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          className={cn(
            "inline-flex size-[1.125rem] shrink-0 items-center justify-center rounded-full border text-[10px] font-bold leading-none transition-colors duration-150",
            "outline-none focus-visible:ring-2 focus-visible:ring-offset-1",
            tone === "ops"
              ? "border-[var(--ops-border)] text-[var(--ops-text-tertiary)] hover:border-[var(--ops-accent)] hover:text-[var(--ops-accent)] focus-visible:ring-[var(--ops-accent)] focus-visible:ring-offset-[var(--ops-surface)]"
              : "border-gt-border-accent/70 bg-gt-bg/50 text-gt-text-muted hover:border-gt-yellow/80 hover:text-gt-yellow focus-visible:ring-gt-yellow focus-visible:ring-offset-gt-bg",
            className
          )}
          onClick={(event) => {
            event.preventDefault();
            event.stopPropagation();
          }}
          onPointerDown={(event) => event.stopPropagation()}
        >
          <span aria-hidden>!</span>
        </button>
      </TooltipTrigger>
      <TooltipContent
        side={side}
        align={align}
        tone={tone}
        className="max-w-[18rem]"
      >
        {title ? (
          <p className="mb-0.5 font-semibold tracking-tight">{title}</p>
        ) : null}
        <p className={title ? "leading-relaxed opacity-90" : "leading-relaxed"}>
          {hint}
        </p>
      </TooltipContent>
    </Tooltip>
  );
}
