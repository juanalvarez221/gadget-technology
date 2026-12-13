"use client";

import type { ReactNode } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";

export function StoreTooltipProvider({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider
      delayDuration={420}
      skipDelayDuration={0}
      disableHoverableContent
    >
      {children}
    </TooltipProvider>
  );
}
