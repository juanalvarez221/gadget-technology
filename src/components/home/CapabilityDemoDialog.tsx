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
            "fixed inset-0 z-50 bg-black/75 backdrop-blur-sm",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
        />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-50 flex flex-col overflow-hidden border border-gt-border-accent bg-gt-bg shadow-[0_24px_80px_rgba(0,0,0,0.55)] outline-none",
            "pb-[env(safe-area-inset-bottom,0px)]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "inset-x-0 bottom-0 top-auto max-h-[min(92dvh,720px)] min-h-[min(72dvh,560px)] w-full rounded-t-[20px]",
            "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:min-h-0 sm:max-h-[min(88dvh,680px)] sm:w-[min(100vw-2rem,42rem)]",
            "sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0",
            "sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95",
            "sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0"
          )}
          aria-describedby={undefined}
        >
          <div
            className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-gt-border sm:hidden"
            aria-hidden
          />
          <header className="flex shrink-0 items-center justify-between gap-3 border-b border-gt-yellow/15 bg-gradient-to-b from-[#1A1608]/90 to-transparent px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <p className="type-kicker text-gt-yellow">
                Demo en vivo
              </p>
              <DialogPrimitive.Title className="mt-0.5 font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
                {capability ? `${capability} · El Inspector` : "El Inspector"}
              </DialogPrimitive.Title>
            </div>
            <DialogPrimitive.Close
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-gt-border bg-gt-surface/60 text-muted transition hover:border-gt-border-accent hover:bg-gt-surface-elevated hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
              aria-label="Cerrar ejemplo"
            >
              <X className="h-4 w-4" aria-hidden />
            </DialogPrimitive.Close>
          </header>

          {capability && (
            <div className="flex min-h-0 flex-1 flex-col p-3 sm:p-4">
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
