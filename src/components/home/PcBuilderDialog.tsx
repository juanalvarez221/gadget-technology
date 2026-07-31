"use client";

import { useRef } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { X } from "lucide-react";
import { PcBuilderSimulator } from "@/components/home/PcBuilderSimulator";
import type { PcBuildMode } from "@/data/pcBuilder";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

interface PcBuilderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialMode?: PcBuildMode;
}

export function PcBuilderDialog({
  open,
  onOpenChange,
  initialMode = "guided",
}: PcBuilderDialogProps) {
  const contentRef = useRef<HTMLDivElement>(null);
  const sessionKey = open ? initialMode : "closed";

  useGSAP(
    () => {
      const el = contentRef.current;
      if (!el || !open) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, scale: 0.97, y: 18 },
          { autoAlpha: 1, scale: 1, y: 0, duration: 0.42, ease: "power3.out" }
        );
      });
      return () => mm.revert();
    },
    { dependencies: [open], scope: contentRef }
  );

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-[60] bg-black/80 backdrop-blur-md",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
        />
        <DialogPrimitive.Content
          ref={contentRef}
          className={cn(
            "pc-builder-dialog fixed z-[60] flex flex-col overflow-hidden outline-none",
            "border border-gt-border-accent bg-[#07070a] shadow-[0_32px_100px_rgba(0,0,0,0.65)]",
            "pb-[env(safe-area-inset-bottom,0px)]",
            "inset-x-0 bottom-0 top-auto max-h-[96dvh] min-h-[88dvh] w-full rounded-t-[22px]",
            "sm:inset-3 sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:min-h-0 sm:max-h-[min(92dvh,820px)]",
            "sm:w-[min(100vw-1.5rem,72rem)] sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl"
          )}
          aria-describedby={undefined}
          onOpenAutoFocus={(e) => e.preventDefault()}
        >
          <div
            className="mx-auto mt-2.5 h-1 w-11 shrink-0 rounded-full bg-gt-border sm:hidden"
            aria-hidden
          />

          <header className="relative shrink-0 border-b border-gt-yellow/15 bg-gradient-to-b from-[#1a1608]/95 to-transparent px-4 py-3.5 sm:px-5 sm:py-4">
            <div className="blueprint-grid pointer-events-none absolute inset-0 opacity-20" aria-hidden />
            <div className="relative flex items-start justify-between gap-3">
              <div className="min-w-0 pr-10">
                <p className="type-kicker text-gt-yellow sm:text-xs">
                  {"// Simulador de armado"}
                </p>
                <DialogPrimitive.Title className="mt-0.5 font-display text-lg font-extrabold tracking-tight text-foreground sm:text-xl">
                  Armá tu PC
                </DialogPrimitive.Title>
                <p className="mt-1 hidden text-xs text-gt-text-secondary sm:block">
                  {initialMode === "guided"
                    ? "Guiado paso a paso · sin tecnicismos"
                    : "Modo técnico · compatibilidad DDR y PSU"}
                </p>
              </div>
              <DialogPrimitive.Close
                className="absolute right-0 top-0 inline-flex h-10 w-10 cursor-pointer items-center justify-center rounded-xl border border-gt-border bg-gt-surface/60 text-gt-text-secondary transition hover:border-gt-yellow/40 hover:bg-gt-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
                aria-label="Cerrar simulador"
              >
                <X className="h-4 w-4" />
              </DialogPrimitive.Close>
            </div>
          </header>

          <div className="pc-builder-bay relative flex min-h-0 flex-1 flex-col overflow-hidden">
            {open && (
              <PcBuilderSimulator key={sessionKey} initialMode={initialMode} />
            )}
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
