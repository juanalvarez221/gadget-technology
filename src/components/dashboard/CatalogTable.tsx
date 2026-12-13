import Link from "next/link";
import { formatMoney } from "@/lib/formatMoney";
import type { CatalogProductRow } from "@/lib/dashboard/queries.server";

interface CatalogTableProps {
  rows: readonly CatalogProductRow[];
}

const VARIANT_LABELS: Record<string, string> = {
  standard: "—",
  recommended: "Recomendado",
  anchor: "Referencia",
};

export function CatalogTable({ rows }: CatalogTableProps) {
  if (rows.length === 0) {
    return (
      <p className="rounded-xl border border-dashed border-border px-4 py-8 text-center text-sm text-muted">
        Todavía no hay productos.
      </p>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-border">
      <table className="w-full min-w-[560px] text-sm">
        <thead>
          <tr className="border-b border-border bg-background/50 text-left text-muted">
            <th className="px-4 py-3 font-medium">Producto</th>
            <th className="px-3 py-3 font-medium">Categoría</th>
            <th className="px-3 py-3 text-right font-medium">Venta</th>
            <th className="px-3 py-3 text-right font-medium">Compra</th>
            <th className="px-3 py-3 font-medium">Estado</th>
            <th className="px-4 py-3 font-medium">Nota</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr
              key={row.slug}
              className="border-b border-border last:border-0 hover:bg-muted/20"
            >
              <td className="px-4 py-3">
                <Link
                  href={`/product/${row.slug}`}
                  className="font-medium hover:text-gadget hover:underline"
                >
                  {row.name}
                </Link>
                <p className="text-xs text-muted">{row.brand}</p>
              </td>
              <td className="px-3 py-3 text-muted">{row.category}</td>
              <td className="px-3 py-3 text-right tabular-nums">
                {formatMoney(row.priceCop)}
              </td>
              <td className="px-3 py-3 text-right tabular-nums text-muted">
                {row.costCop == null ? "—" : formatMoney(row.costCop)}
              </td>
              <td className="px-3 py-3 text-muted">
                {row.condition === "refurbished" ? "2da" : "Nuevo"}
              </td>
              <td className="px-4 py-3 text-muted">
                {VARIANT_LABELS[row.variant] ?? "—"}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
