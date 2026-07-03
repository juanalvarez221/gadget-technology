"use client";

import { cn } from "@/lib/cn";

export function GridBackground({ className }: { className?: string }) {
  return (
    <div className={cn("pointer-events-none absolute inset-0 overflow-hidden", className)}>
      <div className="absolute inset-0 tech-grid-bg opacity-40" />
      <div className="absolute -left-1/4 top-1/4 h-80 w-80 rounded-full radar-pulse blur-3xl" />
    </div>
  );
}
