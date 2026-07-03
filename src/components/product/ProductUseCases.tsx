import type { Product } from "@/types/product";
import { Check, AlertCircle } from "lucide-react";

interface ProductUseCasesProps {
  product: Product;
}

export function ProductUseCases({ product }: ProductUseCasesProps) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="glass-card rounded-xl p-6">
        <h2 className="mb-4 text-lg font-semibold">Casos de uso</h2>
        <ul className="space-y-2">
          {product.useCases.map((uc) => (
            <li key={uc} className="flex items-center gap-2 text-sm">
              <span className="h-1.5 w-1.5 rounded-full bg-cyan" />
              {uc}
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-4">
        <div className="glass-card rounded-xl p-6">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-available">
            <Check className="h-4 w-4" /> Ventajas
          </h3>
          <ul className="space-y-2 text-sm text-muted">
            {product.pros.map((p) => (
              <li key={p}>· {p}</li>
            ))}
          </ul>
        </div>
        <div className="glass-card rounded-xl p-6">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-gadget">
            <AlertCircle className="h-4 w-4" /> Consideraciones
          </h3>
          <ul className="space-y-2 text-sm text-muted">
            {product.considerations.map((c) => (
              <li key={c}>· {c}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
