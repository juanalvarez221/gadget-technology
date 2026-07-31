import type { Product } from "@/types/product";
import {
  pickBestForContext,
  pickBudgetOption,
  type CompareContext,
} from "@/lib/compareInsight";
import { formatMoney } from "@/lib/formatMoney";
import { ScanSearch } from "lucide-react";
import { cn } from "@/lib/cn";

interface AdvisorVerdictCardProps {
  products: Product[];
  context?: CompareContext | null;
  className?: string;
}

export function AdvisorVerdictCard({
  products,
  context,
  className,
}: AdvisorVerdictCardProps) {
  if (products.length < 2) return null;

  const best = pickBestForContext(products, context);
  const budgetPick = pickBudgetOption(products);
  if (!best || !budgetPick) return null;

  const samePick = best.slug === budgetPick.slug;
  const hasContext = Boolean(context?.uso || context?.prioridad);

  return (
    <div className={cn("lab-panel rounded-xl p-5 sm:p-6", className)}>
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gt-border-accent bg-gt-yellow-glow">
          <ScanSearch className="h-5 w-5 text-gt-yellow" aria-hidden />
        </div>
        <div className="min-w-0 space-y-3">
          <div>
            <p className="type-kicker text-gt-yellow">
              {hasContext ? "Opción para tu caso" : "Lectura del Inspector"}
            </p>
            <h3 className="mt-1 font-display text-base font-bold tracking-tight text-foreground sm:text-lg">
              {best.name}
            </h3>
            {hasContext && context && (
              <p className="mt-1.5 text-sm text-gt-text-secondary">
                Según tu uso ({context.uso}) y prioridad ({context.prioridad}), esta es la opción
                que mejor encaja — no necesariamente la más cara.
              </p>
            )}
            {!hasContext && (
              <p className="mt-1.5 text-sm text-gt-text-secondary">
                Sin un perfil de uso definido, Gadget prioriza certeza de compra y criterio
                técnico frente al precio solo.
              </p>
            )}
          </div>

          <div className="space-y-2 text-sm leading-relaxed text-foreground/90">
            <p>
              <span className="text-gt-text-secondary">Por qué: </span>
              {best.verdict}
            </p>
            {!samePick && (
              <p>
                Si el presupuesto manda,{" "}
                <strong className="font-medium text-foreground">{budgetPick.name}</strong> (
                {formatMoney(budgetPick.price)}) es la opción más liviana — pero revisá su perfil:{" "}
                {budgetPick.certaintyProfile}.
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
