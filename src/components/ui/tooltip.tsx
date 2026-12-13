"use client";

import * as React from "react";
import * as TooltipPrimitive from "@radix-ui/react-tooltip";
import { cn } from "@/lib/cn";

const TooltipProvider = TooltipPrimitive.Provider;
const Tooltip = TooltipPrimitive.Root;
const TooltipTrigger = TooltipPrimitive.Trigger;

export type TooltipTone = "ops" | "store";

type TooltipContentProps = React.ComponentPropsWithoutRef<
  typeof TooltipPrimitive.Content
> & {
  tone?: TooltipTone;
};

const TooltipContent = React.forwardRef<
  React.ElementRef<typeof TooltipPrimitive.Content>,
  TooltipContentProps
>(({ className, sideOffset = 8, tone = "ops", ...props }, ref) => (
  <TooltipPrimitive.Portal>
    <TooltipPrimitive.Content
      ref={ref}
      sideOffset={sideOffset}
      className={cn(
        "z-50 overflow-hidden px-3 py-2 text-xs shadow-lg",
        "animate-in fade-in-0 zoom-in-95",
        tone === "store"
          ? "rounded-xl border border-gt-yellow/30 bg-gt-bg/95 text-foreground shadow-[0_16px_40px_rgba(0,0,0,0.5)] backdrop-blur-md"
          : "rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-surface-elevated)] text-[var(--ops-text-primary)]",
        className
      )}
      {...props}
    />
  </TooltipPrimitive.Portal>
));
TooltipContent.displayName = TooltipPrimitive.Content.displayName;

export { Tooltip, TooltipTrigger, TooltipContent, TooltipProvider };
