"use client";

import Link from "next/link";
import { useMemo } from "react";
import { motion } from "framer-motion";
import { ArrowRight, TrendingUp } from "lucide-react";
import { ProductCarousel } from "@/components/home/ProductCarousel";
import {
  HomeSectionBody,
  HomeSectionHeader,
  HomeViewportSection,
} from "@/components/home/HomeViewportSection";
import { fadeUp, VIEWPORT } from "@/lib/animations";
import { useCatalogProducts } from "@/components/catalog/CatalogProvider";
import { selectFeaturedProducts } from "@/lib/catalog/selectors";

export function BestSellers() {
  const catalog = useCatalogProducts();
  const items = useMemo(() => selectFeaturedProducts(catalog), [catalog]);

  return (
    <HomeViewportSection innerClassName="max-w-7xl">
      <HomeSectionHeader>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={fadeUp}
          className="flex flex-wrap items-end justify-between gap-4 sm:gap-6"
        >
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-gt-border-accent bg-gt-yellow-glow px-3 py-1">
              <TrendingUp className="h-3.5 w-3.5 text-gt-yellow" />
              <span className="type-kicker text-gt-yellow">
                Más vendidos
              </span>
            </div>
            <h2
              className="mt-3 font-display font-bold leading-tight text-foreground sm:mt-4"
              style={{ fontSize: "clamp(1.65rem, 3.8dvh, 2.25rem)" }}
            >
              Si dudás, empezá por{" "}
              <span className="text-gt-yellow">lo que más se vende</span>
            </h2>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/catalog"
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-gt-border px-4 py-2.5 text-sm text-gt-text-secondary transition-all duration-200 hover:border-gt-yellow hover:text-gt-yellow"
            >
              Ver catálogo
              <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </motion.div>
      </HomeSectionHeader>

      <HomeSectionBody className="pt-2">
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={fadeUp}
          className="w-full"
        >
          <ProductCarousel
            products={items}
            ariaLabel="Productos más vendidos"
            className="w-full"
          />
        </motion.div>
      </HomeSectionBody>
    </HomeViewportSection>
  );
}
