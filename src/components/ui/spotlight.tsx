"use client";

import { cn } from "@/lib/cn";

export function Spotlight({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "pointer-events-none absolute -top-40 left-1/2 h-[500px] w-[500px] -translate-x-1/2 rounded-full bg-electric/10 blur-[100px]",
        className
      )}
    />
  );
}
