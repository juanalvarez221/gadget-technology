"use client";

import { motion } from "framer-motion";
import { Star } from "lucide-react";
import { fadeUp, staggerContainer, VIEWPORT } from "@/lib/animations";
import { useCountUp } from "@/lib/useCountUp";

function BigStat({
  value,
  suffix,
  decimals = 0,
  label,
}: {
  value: number;
  suffix: string;
  decimals?: number;
  label: string;
}) {
  const [count, ref] = useCountUp(value, { duration: 1.5, decimals });
  return (
    <div className="text-center">
      <p className="font-display text-5xl font-extrabold text-gt-yellow">
        <span ref={ref}>{decimals ? count.toFixed(decimals) : count}</span>
        {suffix}
      </p>
      <p className="mt-2 text-sm text-gt-text-secondary">{label}</p>
    </div>
  );
}

const testimonials = [
  {
    quote:
      "Vine con dudas entre dos laptops y salí con la decisión clara. Gadget no me vendió la más cara, me vendió la que necesitaba.",
    name: "Camila R.",
    city: "Medellín",
    product: "MacBook Air M2",
    initials: "CR",
  },
  {
    quote:
      "Monté mi PC gamer con orientación de Gadget. Cada componente fue justificado. No gasté un peso de más.",
    name: "Sebastián M.",
    city: "Bogotá",
    product: "PC Gaming Custom",
    initials: "SM",
  },
  {
    quote:
      "Necesitaba un equipo para diseño y edición. Me explicaron las diferencias reales entre opciones. Volví a comprar el monitor aquí.",
    name: "Laura V.",
    city: "Cali",
    product: "Monitor 4K + Tablet",
    initials: "LV",
  },
];

export function SocialProof() {
  return (
    <section className="relative z-10 border-y border-gt-border bg-gt-surface/30 px-4 py-20 sm:px-6 lg:px-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-12 text-center">
          <p className="font-mono text-[11px] uppercase tracking-[0.15em] text-gt-yellow">
            // QUIENES CONFÍAN EN NOSOTROS
          </p>
          <h2 className="mt-2 font-display text-[2rem] font-bold text-foreground">
            Cientos de colombianos ya eligieron con criterio
          </h2>
        </div>

        {/* Stats grandes */}
        <div className="mx-auto mb-14 grid max-w-3xl grid-cols-1 gap-8 sm:grid-cols-3">
          <BigStat value={500} suffix="+" label="Clientes atendidos" />
          <BigStat value={98} suffix="%" label="Recomendarían Gadget Technology" />
          <BigStat value={4.9} suffix="★" decimals={1} label="Calificación promedio" />
        </div>

        {/* Testimonios */}
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={staggerContainer}
          className="grid gap-4 md:grid-cols-3"
        >
          {testimonials.map((t) => (
            <motion.figure
              key={t.name}
              variants={fadeUp}
              className="relative flex flex-col rounded-xl border border-gt-border bg-gt-surface p-6"
            >
              <span
                className="absolute right-5 top-2 font-display leading-none text-gt-yellow/15"
                style={{ fontSize: "4rem" }}
                aria-hidden
              >
                &rdquo;
              </span>
              <div className="mb-3 flex gap-0.5">
                {Array.from({ length: 5 }).map((_, s) => (
                  <Star key={s} className="h-4 w-4 fill-gt-yellow text-gt-yellow" />
                ))}
              </div>
              <blockquote className="flex-1 text-sm leading-[1.6] text-gt-text-secondary">
                {t.quote}
              </blockquote>
              <figcaption className="mt-5 flex items-center gap-3 border-t border-gt-border pt-4">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gt-border font-mono text-[13px] font-semibold text-gt-yellow">
                  {t.initials}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">{t.name}</span>
                  <span className="block text-xs text-gt-text-muted">{t.city}</span>
                  <span className="mt-0.5 block font-mono text-[11px] text-gt-text-secondary">
                    {t.product}
                  </span>
                </span>
              </figcaption>
            </motion.figure>
          ))}
        </motion.div>
      </div>
    </section>
  );
}
