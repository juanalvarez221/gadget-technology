import type { Product } from "@/types/product";

interface ProductSpecsProps {
  product: Product;
}

export function ProductSpecs({ product }: ProductSpecsProps) {
  return (
    <div className="glass-card rounded-xl p-6">
      <h2 className="mb-4 text-lg font-semibold">Especificaciones</h2>
      <dl className="divide-y divide-border">
        {Object.entries(product.specs).map(([key, value]) => (
          <div key={key} className="flex justify-between gap-4 py-3 text-sm">
            <dt className="text-muted">{key}</dt>
            <dd className="text-right font-medium">{value}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
