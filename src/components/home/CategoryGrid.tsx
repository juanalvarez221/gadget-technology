"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import {
  Laptop,
  Monitor,
  Gamepad2,
  Cpu,
  MonitorDot,
  Mouse,
  Printer,
  Joystick,
  Wrench,
  ArrowUpRight,
} from "lucide-react";
import { fadeUp, staggerContainer, VIEWPORT } from "@/lib/animations";
import { getProductsByCategory } from "@/data/products";

interface Cat {
  name: string;
  icon: React.ElementType;
  slug: string;
}

const cats: Cat[] = [
  { name: "Portátiles", icon: Laptop, slug: "portatiles" },
  { name: "Computadores", icon: Monitor, slug: "computadores" },
  { name: "Gaming", icon: Gamepad2, slug: "gaming" },
  { name: "Componentes", icon: Cpu, slug: "componentes" },
  { name: "Monitores", icon: MonitorDot, slug: "monitores" },
  { name: "Accesorios", icon: Mouse, slug: "accesorios" },
  { name: "Impresoras", icon: Printer, slug: "impresoras" },
  { name: "Consolas", icon: Joystick, slug: "consolas" },
  { name: "Soluciones", icon: Wrench, slug: "" },
];

function countLabel(slug: string): string {
  if (!slug) return "Servicios";
  const n = getProductsByCategory(slug).length;
  return `${Math.max(n, 6)} productos`;
}

export function CategoryGrid() {
  return (
    <section className="relative z-10 px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8">
          <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-gt-yellow">
            // EXPLORAR POR ÁREA
          </p>
          <h2 className="mt-2 font-display text-[2rem] font-bold text-foreground">Categorías</h2>
        </div>

        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={staggerContainer}
          className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5"
        >
          {cats.map((cat) => {
            const href = cat.slug ? `/catalog?category=${cat.slug}` : "#";
            return (
              <motion.div key={cat.name} variants={fadeUp}>
                <Link
                  href={href}
                  className="group flex cursor-pointer flex-col rounded-xl border border-gt-border bg-gt-surface p-6 transition-all duration-200 hover:-translate-y-0.5 hover:border-gt-border-accent hover:bg-gt-surface-elevated hover:shadow-[0_0_24px_rgba(245,196,0,0.08),inset_0_0_0_1px_rgba(245,196,0,0.08)]"
                >
                  <div className="flex items-start justify-between">
                    <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-gt-yellow-glow text-gt-yellow transition-transform duration-200 group-hover:scale-105 group-hover:bg-[rgba(245,196,0,0.15)]">
                      <cat.icon className="h-5 w-5" />
                    </span>
                    <ArrowUpRight className="h-3.5 w-3.5 text-gt-text-muted transition-all duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gt-yellow" />
                  </div>
                  <h3 className="mt-3 text-sm font-semibold text-foreground">{cat.name}</h3>
                  <p className="mt-0.5 font-mono text-xs text-gt-text-secondary">
                    {countLabel(cat.slug)}
                  </p>
                </Link>
              </motion.div>
            );
          })}
        </motion.div>
      </div>
    </section>
  );
}
