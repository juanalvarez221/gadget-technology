"use client";

import Link from "next/link";
import { useMemo } from "react";
import { ArrowRight } from "lucide-react";
import { ProductCarousel } from "@/components/home/ProductCarousel";
import {
  HomeSectionBody,
  HomeSectionHeader,
  HomeViewportSection,
} from "@/components/home/HomeViewportSection";
import { Reveal } from "@/components/motion/Reveal";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { selectFeaturedProducts } from "@/lib/catalog/selectors";

export function BestSellers() {
  const catalog = useCatalogProducts();
  const items = useMemo(() => selectFeaturedProducts(catalog), [catalog]);

  if (items.length === 0) return null;

  return (
    <HomeViewportSection innerClassName="max-w-7xl">
      <HomeSectionHeader>
        <Reveal className="flex flex-wrap items-end justify-between gap-4 sm:gap-6">
          <div className="max-w-2xl">
            <p className="type-kicker text-gt-yellow">Lo que más sale del local</p>
            <h2
              className="mt-3 font-display font-bold leading-tight text-foreground sm:mt-4"
              style={{ fontSize: "clamp(1.65rem, 3.8dvh, 2.25rem)" }}
            >
              Si dudás, empezá por{" "}
              <span className="text-gt-yellow">lo que se lleva</span>
            </h2>
          </div>

          <Link
            href="/catalog"
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gt-border px-4 py-2.5 text-sm text-gt-text-secondary transition-all duration-200 hover:border-gt-yellow hover:text-gt-yellow"
          >
            Toda la vitrina
            <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
      </HomeSectionHeader>

      <HomeSectionBody className="pt-2">
        <Reveal delay={0.06} className="w-full">
          <ProductCarousel
            products={items}
            ariaLabel="Lo que más se lleva del local"
            className="w-full"
          />
        </Reveal>
      </HomeSectionBody>
    </HomeViewportSection>
  );
}
