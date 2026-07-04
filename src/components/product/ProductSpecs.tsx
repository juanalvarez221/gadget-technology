import type { Product } from "@/types/product";

interface ProductSpecsProps {
  product: Product;
}

export function ProductSpecs({ product }: ProductSpecsProps) {
  return (
    <div className="glass-card rounded-xl p-6">
      <h2 className="mb-4 text-lg font-semibold">Specs marcadas para verificar</h2>
      <ul className="divide-y divide-border">
        {product.specsHighlight.map((spec) => (
          <li key={spec} className="py-3 font-mono text-sm text-gt-text-secondary">
            {spec}
          </li>
        ))}
      </ul>
    </div>
  );
}
