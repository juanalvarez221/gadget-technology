"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, Minus, Plus, Trash2 } from "lucide-react";
import { Sheet, SheetContent, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { formatMoney } from "@/lib/formatMoney";
import { useCart } from "@/hooks/useCart";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import type { Product } from "@/data/products";

gsap.registerPlugin(useGSAP);

interface CartSheetProps {
  open: boolean;
  onClose: () => void;
}

export function CartSheet({ open, onClose }: CartSheetProps) {
  const { cart, count, setQty, remove, clear } = useCart();
  const catalog = useCatalogProducts();
  const bodyRef = useRef<HTMLDivElement>(null);

  const rows = cart
    .map((line) => {
      const product = catalog.find((p) => p.slug === line.slug);
      if (!product) return null;
      return { line, product };
    })
    .filter(Boolean) as {
    line: { slug: string; qty: number };
    product: Product;
  }[];

  const subtotal = rows.reduce((sum, r) => sum + r.product.price * r.line.qty, 0);

  useGSAP(
    () => {
      const el = bodyRef.current;
      if (!el || !open) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.fromTo(
          el,
          { autoAlpha: 0, x: 12 },
          { autoAlpha: 1, x: 0, duration: 0.32, ease: "power3.out" }
        );
      });
      return () => mm.revert();
    },
    { dependencies: [open], revertOnUpdate: true }
  );

  return (
    <Sheet open={open} onOpenChange={(v) => !v && onClose()}>
      <SheetContent className="flex flex-col">
        <SheetTitle className="pr-10 font-display text-lg font-bold tracking-tight">
          Tu carrito{count > 0 ? ` · ${count}` : ""}
        </SheetTitle>

        <div ref={bodyRef} className="mt-4 flex min-h-0 flex-1 flex-col">
          {rows.length === 0 ? (
            <div className="mt-8 flex flex-1 flex-col items-center text-center">
              <p className="font-display text-lg font-bold text-foreground">Carrito vacío</p>
              <p className="mt-2 max-w-[220px] text-sm text-gt-text-secondary">
                Sumá productos del catálogo para continuar.
              </p>
              <Button className="mt-8 w-full" asChild>
                <Link href="/catalog" onClick={onClose}>
                  Ir al catálogo
                </Link>
              </Button>
            </div>
          ) : (
            <>
              <ul className="flex-1 space-y-3 overflow-y-auto pr-0.5">
                {rows.map(({ line, product }) => (
                  <li
                    key={product.slug}
                    className="flex gap-3 rounded-xl border border-gt-border bg-gt-surface/60 p-3"
                  >
                    <Link
                      href={`/product/${product.slug}`}
                      onClick={onClose}
                      className="relative h-16 w-16 shrink-0 overflow-hidden rounded-lg bg-white"
                    >
                      <Image
                        src={product.image}
                        alt={product.name}
                        fill
                        sizes="64px"
                        className="object-contain p-1.5"
                      />
                    </Link>
                    <div className="min-w-0 flex-1">
                      <Link
                        href={`/product/${product.slug}`}
                        onClick={onClose}
                        className="line-clamp-2 text-sm font-medium leading-snug text-foreground hover:text-gt-yellow"
                      >
                        {product.name}
                      </Link>
                      <p className="mt-1 font-mono text-sm font-semibold text-gt-yellow">
                        {formatMoney(product.price)}
                      </p>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg border border-gt-border">
                          <button
                            type="button"
                            className="inline-flex h-9 w-9 items-center justify-center text-gt-text-secondary transition hover:text-gt-yellow"
                            aria-label="Restar"
                            onClick={() => setQty(product.slug, line.qty - 1)}
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-7 text-center font-mono text-xs">
                            {line.qty}
                          </span>
                          <button
                            type="button"
                            className="inline-flex h-9 w-9 items-center justify-center text-gt-text-secondary transition hover:text-gt-yellow"
                            aria-label="Sumar"
                            onClick={() => setQty(product.slug, line.qty + 1)}
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-gt-text-muted transition hover:bg-gt-surface-elevated hover:text-red-400"
                          aria-label={`Quitar ${product.name}`}
                          onClick={() => remove(product.slug)}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </li>
                ))}
              </ul>

              <div className="mt-4 border-t border-gt-border pt-4">
                <div className="mb-4 flex items-baseline justify-between gap-3">
                  <span className="text-sm text-gt-text-secondary">Subtotal</span>
                  <span className="font-mono text-lg font-bold text-gt-yellow">
                    {formatMoney(subtotal)}
                  </span>
                </div>
                <Button asChild className="w-full">
                  <Link href="/checkout" onClick={onClose}>
                    Ir al checkout
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                </Button>
                <button
                  type="button"
                  className="mt-3 w-full text-center text-xs text-gt-text-muted underline-offset-2 transition hover:text-gt-yellow hover:underline"
                  onClick={clear}
                >
                  Vaciar
                </button>
              </div>
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  );
}
