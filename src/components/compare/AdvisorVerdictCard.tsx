import type { Product } from "@/types/product";
import { formatMoney } from "@/lib/formatMoney";
import { ScanSearch } from "lucide-react";

interface AdvisorVerdictCardProps {
  products: Product[];
}

export function AdvisorVerdictCard({ products }: AdvisorVerdictCardProps) {
  if (products.length < 2) return null;

  const sorted = [...products].sort((a, b) => a.price - b.price);
  const budgetPick = sorted[0];
  const premiumPick = sorted[sorted.length - 1];
  const samePrice = budgetPick.id === premiumPick.id;

  return (
    <div className="lab-panel rounded-xl p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet/25 bg-violet/10">
          <ScanSearch className="h-5 w-5 text-violet" />
        </div>
        <div className="space-y-3">
          <div>
            <h3 className="font-semibold">Veredicto del asesor</h3>
            <p className="mt-1 text-sm text-muted">
              En una tienda común solo ves precios. En Gadget ves contexto de uso y criterio de compra.
            </p>
          </div>
          {!samePrice ? (
            <div className="space-y-2 text-sm leading-relaxed">
              <p>
                Si buscas precio,{" "}
                <strong className="text-foreground">{budgetPick.name}</strong> (
                {formatMoney(budgetPick.price)}) cumple para {budgetPick.recommendedUse.toLowerCase()}.
              </p>
              <p>
                Si quieres más duración y mejor experiencia,{" "}
                <strong className="text-foreground">{premiumPick.name}</strong> (
                {formatMoney(premiumPick.price)}) tiene más sentido: {premiumPick.mainFeature}.
              </p>
              <p className="text-muted">
                La mejor compra depende de cuánto la vas a exigir.
              </p>
            </div>
          ) : (
            <p className="text-sm leading-relaxed text-muted">
              <strong className="text-foreground">{budgetPick.name}</strong> encaja para{" "}
              {budgetPick.bestFor.toLowerCase()}. Revisa consideraciones antes de decidir.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
