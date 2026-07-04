import Link from "next/link";
import { GitCompareArrows, MessageCircle, Package, ShoppingBag } from "lucide-react";
import type { Product } from "@/types/product";
import { getProductBySlug } from "@/data/products";
import { GadgetCertainty } from "@/components/shared/GadgetCertainty";
import { PriceTag } from "@/components/shared/PriceTag";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/formatMoney";
import { buildWhatsAppUrl } from "@/lib/whatsapp";

interface ProductSummaryProps {
  product: Product;
}

export function ProductSummary({ product }: ProductSummaryProps) {
  const comboProduct = product.combo ? getProductBySlug(product.combo.slug) : undefined;

  return (
    <div className="space-y-6">
      <div className="lab-card rounded-2xl p-6 lg:p-8">
        <p className="font-mono text-xs uppercase tracking-widest text-gt-text-secondary">
          {product.brand}
        </p>
        <h1 className="mt-2 text-2xl font-bold leading-tight md:text-3xl">{product.name}</h1>

        <div className="mt-4">
          <GadgetCertainty certainty={product.certainty} profile={product.certaintyProfile} />
        </div>

        <PriceTag price={product.price} size="lg" className="mt-5" />

        <p className="mt-4 text-sm leading-relaxed text-muted">{product.verdict}</p>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button asChild>
            <a
              href={buildWhatsAppUrl({
                type: "pdp",
                productName: product.name,
                price: product.price,
              })}
              target="_blank"
              rel="noopener noreferrer"
            >
              <MessageCircle className="h-4 w-4" />
              Consultar por WhatsApp
            </a>
          </Button>
          <Button variant="outline" asChild>
            <Link href={`/compare?products=${product.slug}`}>
              <GitCompareArrows className="h-4 w-4" />
              Comparar con otro producto
            </Link>
          </Button>
          <Button variant="secondary">
            <ShoppingBag className="h-4 w-4" />
            Agregar a mi selección
          </Button>
        </div>
      </div>

      <div className="lab-panel rounded-xl p-6">
        <p className="font-mono text-[10px] uppercase tracking-widest text-gt-yellow">
          Veredicto de Gadget
        </p>
        <p className="mt-3 text-sm leading-relaxed text-foreground">{product.verdict}</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="glass-card rounded-xl p-5">
          <h2 className="text-sm font-semibold text-available">Para quién sí</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {product.forWho.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="text-gt-success">·</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
        <div className="glass-card rounded-xl p-5">
          <h2 className="text-sm font-semibold text-gt-yellow">Para quién no</h2>
          <ul className="mt-3 space-y-2 text-sm text-muted">
            {product.notForWho.map((item) => (
              <li key={item} className="flex gap-2">
                <span className="text-gt-text-muted">·</span>
                {item}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {product.combo && comboProduct && (
        <div className="rounded-xl border border-gt-border-accent bg-gt-yellow-ultra p-5">
          <p className="font-mono text-[10px] uppercase tracking-widest text-gt-yellow">
            Gadget arma el combo
          </p>
          <div className="mt-3 flex items-start gap-3">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-gt-border bg-gt-metal-dark">
              <Package className="h-5 w-5 text-gt-yellow" />
            </div>
            <div>
              <Link
                href={`/product/${comboProduct.slug}`}
                className="font-medium text-foreground transition hover:text-gt-yellow"
              >
                {comboProduct.name}
              </Link>
              <p className="mt-1 text-sm text-muted">{product.combo.note}</p>
              <p className="mt-2 font-mono text-sm text-gt-yellow">
                {formatMoney(comboProduct.price)}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
