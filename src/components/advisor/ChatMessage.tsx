"use client";

import type { AdvisorMessage as AdvisorMessageType } from "@/types/advisor";
import { cn } from "@/lib/cn";

interface ChatMessageProps {
  message: AdvisorMessageType;
}

export function ChatMessage({ message }: ChatMessageProps) {
  const isAdvisor = message.role === "advisor";

  return (
    <div className={cn("flex gap-3", !isAdvisor && "flex-row-reverse")}>
      <div
        className={cn(
          "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-xs font-bold",
          isAdvisor
            ? "border border-electric/30 bg-electric/10 text-electric"
            : "border border-border bg-surface text-muted"
        )}
      >
        {isAdvisor ? "G" : "Tú"}
      </div>
      <div
        className={cn(
          "max-w-[88%] rounded-2xl px-4 py-3 text-sm leading-relaxed",
          isAdvisor
            ? "rounded-tl-md border border-border/80 bg-surface/60"
            : "rounded-tr-md bg-background-secondary text-foreground/90"
        )}
      >
        {isAdvisor && (
          <p className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-electric">
            Asesor Gadget
          </p>
        )}
        {message.content}
      </div>
    </div>
  );
}
