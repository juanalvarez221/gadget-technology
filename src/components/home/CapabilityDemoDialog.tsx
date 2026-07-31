"use client";

import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { CapabilityChatDemo } from "@/components/home/CapabilityChatDemo";
import type { CapabilityId } from "@/data/capabilityDemos";
import { cn } from "@/lib/cn";

interface CapabilityDemoDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  capability: CapabilityId | null;
  demoKey: number;
}

/**
 * Capability demo session:
 * - Mobile: true full-screen session (edge-to-edge)
 * - Desktop: centered card
 */
export function CapabilityDemoDialog({
  open,
  onOpenChange,
  capability,
  demoKey,
}: CapabilityDemoDialogProps) {
  return (
    <DialogPrimitive.Root open={open && !!capability} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-50 bg-black/80 backdrop-blur-sm",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "max-md:bg-gt-bg max-md:backdrop-blur-none"
          )}
        />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden border border-gt-border-accent bg-gt-bg outline-none",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            /* Mobile: full viewport session */
            "inset-0 h-[100dvh] max-h-[100dvh] w-full rounded-none border-0",
            "pb-[env(safe-area-inset-bottom,0px)] pt-[env(safe-area-inset-top,0px)]",
            "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
            /* Desktop: centered card */
            "md:inset-auto md:left-1/2 md:top-1/2 md:h-auto md:max-h-[min(88dvh,720px)]",
            "md:w-[min(100vw-2rem,42rem)] md:-translate-x-1/2 md:-translate-y-1/2",
            "md:rounded-2xl md:border md:pb-0 md:pt-0",
            "md:shadow-[0_24px_80px_rgba(0,0,0,0.55)]",
            "md:data-[state=closed]:zoom-out-95 md:data-[state=open]:zoom-in-95",
            "md:data-[state=closed]:slide-out-to-bottom-0 md:data-[state=open]:slide-in-from-bottom-0"
          )}
          aria-describedby={undefined}
        >
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-gt-yellow/15 bg-gradient-to-b from-[#1A1608]/90 to-transparent px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <p className="type-kicker text-gt-yellow">Demo en vivo</p>
              <DialogPrimitive.Title className="mt-0.5 font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
                {capability ? `${capability} · El Inspector` : "El Inspector"}
              </DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close
              className="inline-flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gt-border bg-gt-surface/60 text-muted transition hover:border-gt-border-accent hover:bg-gt-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
              aria-label="Cerrar ejemplo"
            >
              <X className="h-4 w-4" aria-hidden />
            </DialogPrimitive.Close>
          </header>

          {capability && (
            <div className="flex min-h-0 flex-1 flex-col p-0 md:p-4">
              <CapabilityChatDemo
                key={`${capability}-${demoKey}`}
                capability={capability}
                embedded
              />
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
