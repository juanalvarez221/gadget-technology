import Link from "next/link";
import { formatMoney } from "@/lib/formatMoney";
import type { CatalogProductRow } from "@/lib/dashboard/queries.server";

interface CatalogTableProps {
  rows: readonly CatalogProductRow[];
}

const VARIANT_LABELS: Record<string, string> = {
  standard: "Estándar",
  recommended: "Recomendado",
  anchor: "Ancla",
};

export function CatalogTable({ rows }: CatalogTableProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-lg border border-dashed border-border px-4 py-6 text-center text-sm text-muted">
        El catálogo activo no devolvió productos.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[640px] text-sm">
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th className="pb-3 pr-4 font-medium">Producto</th>
            <th className="pb-3 pr-4 font-medium">Marca</th>
            <th className="pb-3 pr-4 font-medium">Categoría</th>
            <th className="pb-3 pr-4 text-right font-medium">Precio</th>
            <th className="pb-3 pr-4 font-medium">Variante</th>
            <th className="pb-3 font-medium">Certeza</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.slug} className="border-b border-border last:border-0">
              <td className="py-3 pr-4">
                <Link
                  href={`/product/${row.slug}`}
                  className="hover:text-gadget hover:underline"
                >
                  {row.name}
                </Link>
              </td>
              <td className="py-3 pr-4 text-muted">{row.brand}</td>
              <td className="py-3 pr-4 capitalize text-muted">{row.category}</td>
              <td className="py-3 pr-4 text-right tabular-nums">
                {formatMoney(row.priceCop)}
              </td>
              <td className="py-3 pr-4">{VARIANT_LABELS[row.variant] ?? row.variant}</td>
              <td className="py-3 capitalize text-muted">{row.certainty}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
