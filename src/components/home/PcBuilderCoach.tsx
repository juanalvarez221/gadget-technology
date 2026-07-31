"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { Lightbulb, Wrench } from "lucide-react";
import type { PcBuildMode } from "@/data/pcBuilder";
import type { GuidedPhase } from "@/lib/pcBuilderCopy";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

interface PcBuilderCoachProps {
  mode: PcBuildMode;
  phase: GuidedPhase;
  headline: string;
  body: string;
  className?: string;
}

export function PcBuilderCoach({
  mode,
  phase,
  headline,
  body,
  className,
}: PcBuilderCoachProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          root.querySelectorAll("[data-coach-el]"),
          { autoAlpha: 0, y: 10 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.42,
            stagger: 0.06,
            ease: "power3.out",
          }
        );
      });
      return () => mm.revert();
    },
    { dependencies: [phase, headline, mode], scope: rootRef, revertOnUpdate: true }
  );

  const Icon = mode === "guided" ? Lightbulb : Wrench;

  return (
    <div
      ref={rootRef}
      className={cn(
        "rounded-xl border px-3.5 py-3 sm:px-4 sm:py-3.5",
        mode === "guided"
          ? "border-gt-yellow/25 bg-gt-yellow/[0.07]"
          : "border-gt-border/80 bg-gt-surface/60",
        className
      )}
      role="status"
      aria-live="polite"
    >
      <div className="flex gap-3">
        <span
          data-coach-el
          className={cn(
            "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border",
            mode === "guided"
              ? "border-gt-yellow/35 bg-gt-yellow/10 text-gt-yellow"
              : "border-gt-border text-gt-text-secondary"
          )}
        >
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p
            data-coach-el
            className="font-display text-sm font-bold leading-snug text-foreground sm:text-base"
          >
            {headline}
          </p>
          <p
            data-coach-el
            className="mt-1 text-xs leading-relaxed text-gt-text-secondary sm:text-sm"
          >
            {body}
          </p>
        </div>
      </div>
    </div>
  );
}

const GUIDED_PHASES: GuidedPhase[] = ["welcome", "use", "budget", "assemble", "complete"];

export function GuidedProgress({ phase }: { phase: GuidedPhase }) {
  const idx = GUIDED_PHASES.indexOf(phase);
  return (
    <div className="flex items-center gap-1" aria-label="Progreso del armado">
      {GUIDED_PHASES.map((p, i) => {
        const done = i < idx;
        const active = p === phase;
        return (
          <div key={p} className="flex flex-1 items-center gap-1">
            <div
              className={cn(
                "h-1.5 flex-1 rounded-full transition-colors duration-300",
                done && "bg-gt-success/70",
                active && "bg-gt-yellow",
                !done && !active && "bg-gt-border/80"
              )}
            />
          </div>
        );
      })}
    </div>
  );
}
