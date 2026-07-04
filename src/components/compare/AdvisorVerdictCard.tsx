import type { Product } from "@/types/product";
import { formatMoney } from "@/lib/formatMoney";
import { ScanSearch } from "lucide-react";

interface AdvisorVerdictCardProps {
  products: Product[];
}

const certaintyRank: Record<Product["certainty"], number> = {
  alto: 3,
  medio: 2,
  condicionado: 1,
};

export function AdvisorVerdictCard({ products }: AdvisorVerdictCardProps) {
  if (products.length < 2) return null;

  const [bestCertainty] = [...products].sort(
    (a, b) => certaintyRank[b.certainty] - certaintyRank[a.certainty] || a.price - b.price
  );
  const budgetPick = [...products].sort((a, b) => a.price - b.price)[0];
  const samePick = bestCertainty.slug === budgetPick.slug;

  return (
    <div className="lab-panel rounded-xl p-6">
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gt-border-accent bg-gt-yellow-glow">
          <ScanSearch className="h-5 w-5 text-gt-yellow" />
        </div>
        <div className="space-y-3">
          <div>
            <h3 className="font-semibold">Veredicto del asesor</h3>
            <p className="mt-1 text-sm text-muted">
              En una tienda común solo ves precios. En Gadget ves contexto de uso y criterio de compra.
            </p>
          </div>
          <div className="space-y-2 text-sm leading-relaxed">
            <p>
              Por certeza de uso, Gadget miraría primero{" "}
              <strong className="text-foreground">{bestCertainty.name}</strong>:{" "}
              {bestCertainty.verdict}
            </p>
            {!samePick && (
              <p>
                Si el presupuesto manda,{" "}
                <strong className="text-foreground">{budgetPick.name}</strong> (
                {formatMoney(budgetPick.price)}) es la opción más liviana, pero revisá su perfil:{" "}
                {budgetPick.certaintyProfile}.
              </p>
            )}
            <p className="text-muted">
              La mejor compra depende de qué tanto coincide el producto con tu uso real, no de cuál
              tiene la ficha más larga.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
