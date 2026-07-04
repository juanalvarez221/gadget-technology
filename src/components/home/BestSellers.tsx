"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { ProductCard } from "@/components/catalog/ProductCard";
import { fadeUp, staggerContainer, VIEWPORT } from "@/lib/animations";
import { getRecommendedByGadget } from "@/data/products";

export function BestSellers() {
  const items = getRecommendedByGadget(4);

  return (
    <section className="relative z-10 px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-gt-yellow">
              // SELECCIÓN GADGET
            </p>
            <h2 className="mt-2 font-display text-[2rem] font-bold text-foreground">
              Recomendados por Gadget
            </h2>
            <p className="mt-2 max-w-xl text-gt-text-secondary">
              Equipos que Gadget validó para usos concretos — no los más caros del catálogo.
            </p>
          </div>
          <Link
            href="/catalog"
            className="hidden cursor-pointer items-center gap-1.5 rounded-lg border border-gt-border px-4 py-2 text-sm text-gt-text-secondary transition-all duration-200 hover:border-gt-yellow hover:text-gt-yellow sm:inline-flex"
          >
            Ver catálogo
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={staggerContainer}
          className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
        >
          {items.map((product, i) => (
            <motion.div key={product.slug} variants={fadeUp}>
              <ProductCard product={product} index={i} />
            </motion.div>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
