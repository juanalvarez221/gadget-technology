"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/components/ui/sheet";
import { cn } from "@/lib/cn";

export interface OpsFormSheetProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
  side?: "right" | "left";
  className?: string;
}

export function OpsFormSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  side = "right",
  className,
}: OpsFormSheetProps) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={side}
        className={cn(
          "!max-w-lg border-[var(--ops-border)] bg-[var(--gt-surface)] p-0 shadow-2xl shadow-black/40",
          "data-[state=open]:animate-in data-[state=closed]:animate-out",
          side === "right"
            ? "data-[state=open]:slide-in-from-right data-[state=closed]:slide-out-to-right"
            : "data-[state=open]:slide-in-from-left data-[state=closed]:slide-out-to-left",
          className
        )}
      >
        <div className="flex h-full flex-col">
          <header className="border-b border-[var(--ops-border)] px-6 py-5 pr-14">
            <SheetTitle className="ops-display text-lg text-[var(--ops-text-primary)]">
              {title}
            </SheetTitle>
            {description ? (
              <SheetDescription className="mt-1 text-sm text-[var(--ops-text-secondary)]">
                {description}
              </SheetDescription>
            ) : (
              <SheetDescription className="sr-only">{title}</SheetDescription>
            )}
          </header>
          <div className="flex-1 overflow-y-auto px-6 py-5">{children}</div>
          {footer ? (
            <footer className="border-t border-[var(--ops-border)] px-6 py-4">
              {footer}
            </footer>
          ) : null}
        </div>
      </SheetContent>
    </Sheet>
  );
}
