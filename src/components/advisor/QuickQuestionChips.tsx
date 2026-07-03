"use client";

import { cn } from "@/lib/cn";

interface QuickQuestionChipsProps {
  questions: string[];
  onSelect: (question: string) => void;
  active?: string;
}

export function QuickQuestionChips({ questions, onSelect, active }: QuickQuestionChipsProps) {
  return (
    <div className="flex flex-wrap gap-2">
      {questions.map((q) => (
        <button
          key={q}
          onClick={() => onSelect(q)}
          className={cn(
            "rounded-full border px-3 py-1.5 text-left text-xs transition sm:text-sm",
            active === q
              ? "border-electric/40 bg-electric/10 text-electric"
              : "border-border bg-surface/30 text-muted hover:border-electric/25 hover:text-foreground"
          )}
        >
          {q}
        </button>
      ))}
    </div>
  );
}
