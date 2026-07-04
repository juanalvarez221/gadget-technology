import type { Product } from "@/types/product";
import { AlertCircle, Check } from "lucide-react";

interface ProductUseCasesProps {
  product: Product;
}

export function ProductUseCases({ product }: ProductUseCasesProps) {
  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div className="glass-card rounded-xl p-6">
        <h2 className="mb-4 text-lg font-semibold">Perfil de certeza</h2>
        <p className="text-sm leading-relaxed text-muted">{product.certaintyProfile}</p>
      </div>
      <div className="space-y-4">
        <div className="glass-card rounded-xl p-6">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-available">
            <Check className="h-4 w-4" /> Para quién sí
          </h3>
          <ul className="space-y-2 text-sm text-muted">
            {product.forWho.map((p) => (
              <li key={p}>· {p}</li>
            ))}
          </ul>
        </div>
        <div className="glass-card rounded-xl p-6">
          <h3 className="mb-3 flex items-center gap-2 font-semibold text-gadget">
            <AlertCircle className="h-4 w-4" /> Para quién no
          </h3>
          <ul className="space-y-2 text-sm text-muted">
            {product.notForWho.map((c) => (
              <li key={c}>· {c}</li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
