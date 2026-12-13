"use client";

import { useRef } from "react";
import Link from "next/link";
import { ShoppingBag } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { Product } from "@/types/product";
import { getCategoryName } from "@/lib/categoryUtils";
import { getCatalogHref } from "@/lib/catalogRoutes";
import { storefrontCategoryForProduct } from "@/lib/catalog/productKind";
import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";
import { useCart } from "@/hooks/useCart";
import { notifyAddedToCart } from "@/lib/cartToast";
import { getProductAvailability } from "@/lib/inventoryAvailability";

gsap.registerPlugin(useGSAP);

interface ProductSummaryProps {
  product: Product;
}

export function ProductSummary({ product }: ProductSummaryProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const { add } = useCart();
  const availability = getProductAvailability(product);
  const storefrontCategory = storefrontCategoryForProduct(product);
  const storefrontCategoryName = getCategoryName(storefrontCategory);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          motionOk: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const nodes = root.querySelectorAll<HTMLElement>("[data-pdp-el]");
          if (context.conditions?.reduceMotion) {
            gsap.set(nodes, { clearProps: "all", autoAlpha: 1 });
            return;
          }

          gsap.fromTo(
            nodes,
            { autoAlpha: 0, y: 18 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.55,
              stagger: 0.06,
              ease: "power3.out",
              delay: 0.12,
            }
          );
        }
      );

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [product.slug] }
  );

  return (
    <>
      <div ref={rootRef} className="flex flex-col lg:sticky lg:top-28">
        <nav
          data-pdp-el
          aria-label="Ruta"
          className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-gt-text-secondary"
        >
          <Link
            href="/catalog"
            className="inline-flex min-h-9 items-center transition-colors hover:text-gt-yellow"
          >
            Catálogo
          </Link>
          <span className="text-gt-text-muted" aria-hidden>
            /
          </span>
          <Link
            href={getCatalogHref(storefrontCategory)}
            className="inline-flex min-h-9 items-center transition-colors hover:text-gt-yellow"
          >
            {storefrontCategoryName}
          </Link>
        </nav>

        <p
          data-pdp-el
          className="type-kicker text-gt-text-muted"
        >
          {product.brand}
          <span className="mx-2 text-gt-text-muted/40">·</span>
          {storefrontCategoryName}
          {product.condition === "refurbished" ? (
            <>
              <span className="mx-2 text-gt-text-muted/40">·</span>
              <span className="text-gt-text-secondary">Reacondicionado</span>
            </>
          ) : null}
        </p>

        <h1
          data-pdp-el
          className="mt-2 font-display text-[clamp(1.65rem,4vw,2.35rem)] font-extrabold leading-[1.12] tracking-[-0.03em] text-balance text-foreground"
        >
          {product.name}
        </h1>

        <p
          data-pdp-el
          className="mt-5 font-mono text-[clamp(1.65rem,3vw,2rem)] font-bold tracking-tight text-gt-yellow"
        >
          {formatMoney(product.price)}
        </p>

        <p
          data-pdp-el
          className="mt-2 type-kicker text-gt-success"
        >
          {availability.label}
          <span className="mx-2 text-gt-text-muted/40">·</span>
          {availability.detail}
        </p>

        {product.specsHighlight.length > 0 && (
          <ul data-pdp-el className="mt-6 flex flex-wrap gap-2">
            {product.specsHighlight.map((spec) => (
              <li
                key={spec}
                className="rounded-md border border-gt-border bg-gt-surface/70 px-2.5 py-1.5 font-mono text-xs text-gt-text-secondary"
              >
                {spec}
              </li>
            ))}
          </ul>
        )}

        <div data-pdp-el className="mt-6 max-w-prose space-y-3">
          {product.verdict.split(/\n+/).map((paragraph) => (
            <p
              key={paragraph.slice(0, 48)}
              className="text-sm leading-relaxed text-gt-text-secondary sm:text-base"
            >
              {paragraph}
            </p>
          ))}
        </div>

        <div data-pdp-el className="mt-8 flex flex-col gap-3">
          <button
            type="button"
            onClick={() => {
              add(product.slug);
              notifyAddedToCart(product.name);
            }}
            className={cn(
              "group inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2.5 rounded-xl bg-gt-yellow px-6 text-sm font-bold tracking-tight text-gt-bg",
              "transition-[transform,background-color,box-shadow] duration-200 ease-out touch-manipulation",
              "hover:bg-gt-yellow-hover hover:shadow-[0_0_28px_rgba(255,120,0,0.35)] active:scale-[0.98]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg"
            )}
          >
            <ShoppingBag className="h-4 w-4" />
            Agregar al carrito
          </button>
          <p className="text-center type-kicker text-gt-text-muted">
            Se suma a tu selección · cierre por WhatsApp
          </p>
        </div>
      </div>
    </>
  );
}
