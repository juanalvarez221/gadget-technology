import Link from "next/link";
import { Star, MessageCircle, GitCompareArrows, ShoppingBag } from "lucide-react";
import type { Product } from "@/types/product";
import { ProductBadge } from "@/components/shared/ProductBadge";
import { PriceTag } from "@/components/shared/PriceTag";
import { Button } from "@/components/ui/button";
import { WHATSAPP_BASE_URL } from "@/lib/constants";

interface ProductSummaryProps {
  product: Product;
}

export function ProductSummary({ product }: ProductSummaryProps) {
  const inStock = product.stock > 0;
  const whatsappMsg = encodeURIComponent(
    `Hola, me interesa el ${product.name}. ¿Me pueden orientar?`
  );

  return (
    <div className="lab-card rounded-2xl p-6 lg:p-8">
      <p className="font-mono text-xs uppercase tracking-widest text-cyan/80">{product.brand}</p>
      <h1 className="mt-2 text-2xl font-bold leading-tight md:text-3xl">{product.name}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1 text-sm">
          <Star className="h-4 w-4 fill-gadget text-gadget" />
          {product.rating}
        </div>
        <span className={inStock ? "text-sm text-available" : "text-sm text-destructive"}>
          {inStock ? `${product.stock} unidades disponibles` : "Sin stock"}
        </span>
      </div>
      <div className="mt-3 flex flex-wrap gap-2">
        {product.badges.map((b) => (
          <ProductBadge key={b} label={b} />
        ))}
      </div>
      <PriceTag price={product.price} oldPrice={product.oldPrice} size="lg" className="mt-4" />
      <p className="mt-4 leading-relaxed text-muted">{product.description}</p>
      <div className="analysis-accent mt-4 text-sm text-foreground/90">{product.advisorReason}</div>
      <div className="mt-6 flex flex-wrap gap-3">
        <Button asChild>
          <a href={`${WHATSAPP_BASE_URL}?text=${whatsappMsg}`} target="_blank" rel="noopener noreferrer">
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
        <Button variant="ghost" asChild>
          <Link href="/advisor">Asesórate con Gadget</Link>
        </Button>
      </div>
    </div>
  );
}
