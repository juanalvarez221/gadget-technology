"use client";

import { useRef, useState } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { Product } from "@/types/product";
import { ProductImage } from "@/components/shared/ProductImage";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

interface ProductGalleryProps {
  product: Product;
}

export function ProductGallery({ product }: ProductGalleryProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const slides = [product.image, ...(product.gallery ?? [])];
  const [active, setActive] = useState(0);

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
          if (context.conditions?.reduceMotion) {
            gsap.set(root, { clearProps: "all", autoAlpha: 1 });
            return;
          }

          gsap.fromTo(
            root,
            { autoAlpha: 0, y: 22, scale: 0.985 },
            {
              autoAlpha: 1,
              y: 0,
              scale: 1,
              duration: 0.65,
              ease: "power3.out",
            }
          );
        }
      );

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [product.slug] }
  );

  return (
    <div
      ref={rootRef}
      className="overflow-hidden rounded-2xl border border-gt-border bg-gt-surface"
    >
      <div className="relative bg-white/[0.02]">
        <ProductImage
          product={product}
          index={active}
          priority
          className="aspect-[5/4] w-full lg:aspect-[4/3]"
          sizes="(max-width: 1024px) 100vw, 50vw"
          imgClassName="p-6 sm:p-10"
        />
      </div>

      {slides.length > 1 && (
        <div className="flex gap-2 overflow-x-auto overscroll-x-contain touch-pan-x border-t border-gt-border bg-gt-bg/40 p-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {slides.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => setActive(i)}
              aria-label={`Ver imagen ${i + 1}`}
              aria-current={i === active ? "true" : undefined}
              className={cn(
                "relative h-14 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg border transition touch-manipulation sm:h-16 sm:w-16",
                i === active
                  ? "border-gt-yellow ring-1 ring-gt-yellow/40"
                  : "border-gt-border hover:border-gt-border-accent"
              )}
            >
              <ProductImage
                product={product}
                index={i}
                className="absolute inset-0"
                sizes="64px"
                imgClassName="p-1.5"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
