import { ArrowLeft, ExternalLink } from "lucide-react";
import { OpsActionButton, OpsEmpty, OpsPageHeader } from "@/components/dashboard/ops";
import { ProductCreateForm } from "@/components/dashboard/ProductCreateForm";
import { actorCan, requirePermission } from "@/lib/auth/authorize.server";
import {
  getCategoriesForAdmin,
  getInventoryProductBySlug,
} from "@/lib/dashboard/queries.server";
import { formatMoney } from "@/lib/formatMoney";
import { inventoryBackHref } from "@/lib/ops/inventoryListState.server";

export const metadata = {
  title: "Editar producto | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardInventoryProductPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const actor = await requirePermission("inventory:read", "/dashboard/inventory");
  const { slug } = await params;
  const decoded = decodeURIComponent(slug);
  const [product, categories, backHref] = await Promise.all([
    getInventoryProductBySlug(decoded),
    getCategoriesForAdmin(),
    inventoryBackHref(),
  ]);
  const canWrite = actorCan(actor, "catalog:write");

  if (!product) {
    return (
      <div>
        <OpsPageHeader title="Producto" />
        <OpsEmpty
          title="No está en el catálogo"
          description="Puede estar archivado o el enlace es viejo."
          action={{ label: "Volver a inventario", href: backHref }}
        />
      </div>
    );
  }

  return (
    <div>
      <OpsPageHeader
        title={product.name}
        description={`${product.brand} · ${product.sku ?? product.slug} · ${
          product.condition === "refurbished" ? "Reacondicionado" : "Nuevo"
        } · venta ${formatMoney(product.priceCop)}${
          product.costCop == null ? "" : ` · compra ${formatMoney(product.costCop)}`
        } · ${product.onHand} en bodega`}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {product.status === "active" ? (
              <OpsActionButton
                variant="ghost"
                href={`/product/${encodeURIComponent(product.slug)}`}
                target="_blank"
                rel="noreferrer"
              >
                <ExternalLink className="size-3.5" aria-hidden />
                Ver en tienda
              </OpsActionButton>
            ) : (
              <span className="inline-flex h-8 items-center rounded border border-[var(--ops-warning)]/40 bg-[var(--ops-warning-subtle)] px-3 text-[11px] font-semibold uppercase tracking-[0.05em] text-[var(--ops-warning)]">
                Borrador
              </span>
            )}
            <OpsActionButton variant="ghost" href={backHref}>
              <ArrowLeft className="size-3.5" aria-hidden />
              Inventario
            </OpsActionButton>
          </div>
        }
      />
      {canWrite ? (
        <ProductCreateForm
          key={`${product.image}:${product.gallery.join("|")}`}
          categories={categories}
          product={product}
        />
      ) : (
        <OpsEmpty
          title="Solo lectura"
          description="Tu rol puede ver el inventario, no editar fichas ni fotos."
          action={{ label: "Volver a inventario", href: backHref }}
        />
      )}
    </div>
  );
}
