"use client";

import Link from "next/link";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X, GitCompareArrows, MessageCircle, ExternalLink } from "lucide-react";
import type { Product } from "@/types/product";
import type { CompareContext } from "@/lib/compareInsight";
import { ProductComparisonTable } from "@/components/compare/ProductComparisonTable";
import { AdvisorVerdictCard } from "@/components/compare/AdvisorVerdictCard";
import { Button } from "@/components/ui/button";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
import { cn } from "@/lib/cn";

interface ComparisonDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  products: Product[];
  context?: CompareContext | null;
  scenarioLabel?: string;
}

export function ComparisonDialog({
  open,
  onOpenChange,
  products,
  context,
  scenarioLabel,
}: ComparisonDialogProps) {
  const compareSlugs = products.map((p) => p.slug).join(",");
  const ready = products.length >= 2;

  return (
    <DialogPrimitive.Root open={open && ready} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay
          className={cn(
            "fixed inset-0 z-[60] bg-black/80 backdrop-blur-sm",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0"
          )}
        />
        <DialogPrimitive.Content
          className={cn(
            "fixed z-[60] flex flex-col overflow-hidden border border-gt-border-accent bg-gt-bg shadow-[0_24px_80px_rgba(0,0,0,0.6)] outline-none",
            "pb-[env(safe-area-inset-bottom,0px)]",
            "data-[state=open]:animate-in data-[state=closed]:animate-out",
            "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
            "inset-x-0 bottom-0 top-auto max-h-[min(94dvh,860px)] w-full rounded-t-[20px]",
            "data-[state=closed]:slide-out-to-bottom data-[state=open]:slide-in-from-bottom",
            "sm:inset-auto sm:left-1/2 sm:top-1/2 sm:max-h-[min(90dvh,820px)] sm:w-[min(100vw-2rem,56rem)]",
            "sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-2xl sm:pb-0",
            "sm:data-[state=closed]:zoom-out-95 sm:data-[state=open]:zoom-in-95",
            "sm:data-[state=closed]:slide-out-to-bottom-0 sm:data-[state=open]:slide-in-from-bottom-0"
          )}
        >
          <div
            className="mx-auto mt-2 h-1 w-10 shrink-0 rounded-full bg-gt-border sm:hidden"
            aria-hidden
          />

          <header className="flex shrink-0 items-start justify-between gap-3 border-b border-border/70 px-4 py-3.5 sm:px-5">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-gt-yellow">
                <GitCompareArrows className="h-4 w-4 shrink-0" aria-hidden />
                <span className="type-kicker">
                  Comparación técnica
                </span>
              </div>
              <DialogPrimitive.Title className="mt-1 font-display text-lg font-bold tracking-tight text-foreground sm:text-xl">
                Criterio antes que precio
              </DialogPrimitive.Title>
              <DialogPrimitive.Description className="mt-1 text-sm text-gt-text-secondary">
                {context
                  ? `Comparando para ${context.uso.toLowerCase()} · prioridad: ${context.prioridad}`
                  : "Diferencias reales entre opciones del catálogo — con veredicto del Inspector."}
              </DialogPrimitive.Description>
            </div>
            <DialogPrimitive.Close
              className="inline-flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-border/80 bg-surface/60 text-muted transition hover:border-border hover:bg-surface hover:text-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
              aria-label="Cerrar comparación"
            >
              <X className="h-4 w-4" aria-hidden />
            </DialogPrimitive.Close>
          </header>

          <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 py-4 sm:px-5 sm:py-5">
            {context && (
              <div className="grid grid-cols-3 gap-px overflow-hidden rounded-xl border border-border/60 bg-border/40">
                {[
                  { label: "Uso", value: context.uso },
                  { label: "Presupuesto", value: context.presupuesto },
                  { label: "Prioridad", value: context.prioridad },
                ].map((item) => (
                  <div key={item.label} className="bg-background-secondary/90 px-3 py-2.5 sm:px-4">
                    <p className="type-kicker text-muted">
                      {item.label}
                    </p>
                    <p className="mt-1 text-xs font-medium text-foreground sm:text-sm">{item.value}</p>
                  </div>
                ))}
              </div>
            )}

            <AdvisorVerdictCard products={products} context={context} />
            <ProductComparisonTable products={products} />
          </div>

          <footer className="flex shrink-0 flex-col gap-2 border-t border-border/70 bg-background-secondary/80 px-4 py-3 sm:flex-row sm:items-center sm:px-5">
            <Button className="flex-1 border-0 btn-shimmer" asChild>
              <a
                href={buildWhatsAppUrl({
                  type: "advisor",
                  scenario: scenarioLabel ?? "Comparación desde el Inspector",
                  productNames: products.map((p) => p.name),
                })}
                target="_blank"
                rel="noopener noreferrer"
              >
                <MessageCircle className="h-4 w-4" />
                Seguir por WhatsApp
              </a>
            </Button>
            <Button variant="outline" className="flex-1" asChild>
              <Link href={`/compare?products=${compareSlugs}`} onClick={() => onOpenChange(false)}>
                <ExternalLink className="h-4 w-4" />
                Abrir comparación completa
              </Link>
            </Button>
          </footer>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
