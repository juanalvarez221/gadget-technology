"use client";

import { useRef } from "react";
import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ProductRecommendations, RelatedProductItem } from "@/lib/productRelations";
import { getCategoryName } from "@/lib/categoryUtils";
import { formatMoney } from "@/lib/formatMoney";
import { ProductImage } from "@/components/shared/ProductImage";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface RelatedProductsProps {
  recommendations: ProductRecommendations;
}

export function RelatedProducts({ recommendations }: RelatedProductsProps) {
  const { similar, pairsWith } = recommendations;
  if (similar.length === 0 && pairsWith.length === 0) return null;

  return (
    <div className="mt-16 border-t border-gt-border bg-gt-surface/30 sm:mt-20">
      <div className="mx-auto max-w-7xl space-y-14 px-4 py-14 sm:px-6 sm:py-16 lg:px-8 lg:py-20">
        {pairsWith.length > 0 && (
          <RecommendationSection
            kicker="Complementa tu setup"
            title="Va bien con este producto"
            description="Accesorios y piezas que suman rendimiento — no relleno."
            items={pairsWith}
          />
        )}

        {similar.length > 0 && (
          <RecommendationSection
            kicker="También mirá"
            title="Productos similares"
            description="Misma categoría, perfil cercano."
            items={similar}
          />
        )}
      </div>
    </div>
  );
}

function RecommendationSection({
  kicker,
  title,
  description,
  items,
}: {
  kicker: string;
  title: string;
  description: string;
  items: RelatedProductItem[];
}) {
  const sectionRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const section = sectionRef.current;
      if (!section) return;

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const header = section.querySelector<HTMLElement>("[data-rel-header]");
        const cards = section.querySelectorAll<HTMLElement>("[data-rel-card]");

        gsap.fromTo(
          header,
          { autoAlpha: 0, y: 16 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.5,
            ease: "power3.out",
            scrollTrigger: { trigger: section, start: "top 85%", once: true },
          }
        );

        gsap.fromTo(
          cards,
          { autoAlpha: 0, y: 20 },
          {
            autoAlpha: 1,
            y: 0,
            duration: 0.45,
            stagger: 0.07,
            ease: "power2.out",
            scrollTrigger: { trigger: section, start: "top 80%", once: true },
          }
        );
      });

      return () => mm.revert();
    },
    { scope: sectionRef }
  );

  return (
    <section ref={sectionRef}>
      <div data-rel-header className="mb-8 max-w-2xl">
        <p className="type-kicker text-gt-yellow">{kicker}</p>
        <h2 className="mt-2 font-display text-xl font-bold tracking-tight md:text-2xl">{title}</h2>
        <p className="mt-2 text-sm text-gt-text-secondary">{description}</p>
      </div>

      <ul
        className={cn(
          "grid gap-4",
          items.length === 1 && "max-w-xl",
          items.length === 2 && "sm:grid-cols-2",
          items.length >= 3 && "sm:grid-cols-2 lg:grid-cols-3"
        )}
      >
        {items.map((item) => (
          <li key={item.product.slug} data-rel-card>
            <RelatedProductCard item={item} />
          </li>
        ))}
      </ul>
    </section>
  );
}

function RelatedProductCard({ item }: { item: RelatedProductItem }) {
  const { product, reason } = item;

  return (
    <Link
      href={`/product/${product.slug}`}
      className={cn(
        "group flex h-full flex-col gap-4 rounded-2xl border border-gt-border bg-gt-bg/40 p-4 transition-[transform,border-color,background-color] duration-200 sm:p-5",
        "hover:-translate-y-0.5 hover:border-gt-border-accent hover:bg-gt-surface/80"
      )}
    >
      <div className="relative aspect-[5/3] w-full overflow-hidden rounded-xl border border-gt-border bg-gt-surface">
        <ProductImage
          product={product}
          className="absolute inset-0"
          sizes="(max-width: 640px) 90vw, 320px"
          imgClassName="p-3"
        />
      </div>

      <div className="flex flex-1 flex-col">
        <div className="flex items-start justify-between gap-3">
          <div>
            <p className="type-kicker text-gt-text-muted">
              {product.brand}
              <span className="mx-1.5 text-gt-text-muted/50">·</span>
              {getCategoryName(product.category)}
            </p>
            <h3 className="mt-2 text-sm font-semibold leading-snug text-foreground transition-colors group-hover:text-gt-yellow">
              {product.name}
            </h3>
          </div>
          <ArrowUpRight className="h-4 w-4 shrink-0 text-gt-text-muted transition-colors group-hover:text-gt-yellow" />
        </div>

        <p className="mt-3 text-xs leading-relaxed text-gt-text-secondary">{reason}</p>

        <p className="mt-auto pt-4 font-mono text-base font-bold text-gt-yellow">
          {formatMoney(product.price)}
        </p>
      </div>
    </Link>
  );
}
