"use client";

import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Bot } from "lucide-react";
import { fadeUp, staggerContainer } from "@/lib/animations";
import { useCountUp } from "@/lib/useCountUp";
import { HeroVisual } from "./HeroVisual";

const SUBTITLE = "Analizamos el catálogo completo para que tú solo decidas.";

function Typewriter() {
  const reduceMotion = useReducedMotion();
  const words = SUBTITLE.split(" ");

  if (reduceMotion) {
    return <>{SUBTITLE}</>;
  }

  return (
    <motion.span
      initial="hidden"
      animate="visible"
      variants={{ visible: { transition: { staggerChildren: 0.05, delayChildren: 0.4 } } }}
    >
      {words.map((word, i) => (
        <motion.span
          key={`${word}-${i}`}
          variants={{ hidden: { opacity: 0 }, visible: { opacity: 1 } }}
          transition={{ duration: 0.25 }}
        >
          {word}{" "}
        </motion.span>
      ))}
    </motion.span>
  );
}

function Stat({ value, suffix, label }: { value: number; suffix: string; label: string }) {
  const [count, ref] = useCountUp(value, { duration: 1.5 });
  return (
    <div>
      <p className="font-mono text-2xl font-bold text-gt-yellow sm:text-3xl">
        <span ref={ref}>{count}</span>
        {suffix}
      </p>
      <p className="mt-1 text-xs text-gt-text-secondary">{label}</p>
    </div>
  );
}

export function HeroSection() {
  return (
    <section className="relative flex min-h-[calc(100vh-4.75rem)] items-center overflow-hidden">
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 70% 60% at 50% -10%, rgba(245,196,0,0.07) 0%, transparent 65%)",
        }}
        aria-hidden
      />

      <div className="relative mx-auto grid w-full max-w-7xl items-center gap-12 px-4 py-16 sm:px-6 lg:grid-cols-[1fr_0.85fr] lg:gap-10 lg:px-8 lg:py-0">
        {/* ── Columna izquierda ── */}
        <motion.div initial="hidden" animate="visible" variants={staggerContainer}>
          <motion.div
            variants={fadeUp}
            className="inline-flex items-center gap-2 rounded-full border border-gt-border-accent bg-gt-yellow-glow px-3 py-1"
          >
            <span className="h-1.5 w-1.5 rounded-full bg-gt-yellow pulse-dot" />
            <span className="text-xs font-medium text-gt-yellow">
              Más de 500 productos analizados — Colombia
            </span>
          </motion.div>

          <motion.h1
            variants={fadeUp}
            className="mt-6 font-display font-extrabold text-foreground"
            style={{
              fontSize: "clamp(2.4rem, 5vw, 4.2rem)",
              lineHeight: 1.08,
              letterSpacing: "-0.03em",
            }}
          >
            No todos necesitan
            <br />
            el gadget más caro.
            <br />
            Necesitan <span className="text-gt-yellow">el correcto.</span>
          </motion.h1>

          <motion.p
            variants={fadeUp}
            className="mt-6 max-w-[460px] text-[1.1rem] leading-relaxed text-gt-text-secondary"
          >
            <Typewriter />
          </motion.p>

          {/* Stats */}
          <motion.div variants={fadeUp} className="mt-8 flex items-center gap-6">
            <Stat value={500} suffix="+" label="Productos activos" />
            <span className="h-10 w-px bg-gt-border" aria-hidden />
            <Stat value={98} suffix="%" label="Clientes satisfechos" />
            <span className="h-10 w-px bg-gt-border" aria-hidden />
            <Stat value={24} suffix="h" label="Soporte técnico" />
          </motion.div>

          {/* CTAs */}
          <motion.div variants={fadeUp} className="mt-8 flex flex-col gap-3 sm:flex-row">
            <Link
              href="/catalog"
              className="group inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] bg-gt-yellow px-7 py-3.5 font-bold text-gt-bg transition-all duration-200 hover:scale-[1.02] hover:bg-gt-yellow-hover hover:shadow-[0_0_30px_rgba(245,196,0,0.45)]"
            >
              Ver catálogo completo
              <ArrowRight className="h-[18px] w-[18px] transition-transform duration-200 group-hover:translate-x-1" />
            </Link>
            <Link
              href="/advisor"
              className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-[10px] border border-gt-border-accent px-7 py-3.5 font-semibold text-foreground transition-all duration-200 hover:border-gt-yellow hover:bg-gt-yellow-glow hover:text-gt-yellow"
            >
              <Bot className="h-[18px] w-[18px] text-gt-yellow" />
              Hablar con Gadget
            </Link>
          </motion.div>

          <motion.p variants={fadeUp} className="mt-4 text-xs text-gt-text-muted">
            Sin registro. Sin complicaciones. Solo la tecnología que necesitas.
          </motion.p>
        </motion.div>

        {/* ── Columna derecha ── */}
        <motion.div
          initial={{ opacity: 0, scale: 0.96 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
          className="mx-auto w-full max-w-[460px] lg:max-w-none"
        >
          <HeroVisual />
        </motion.div>
      </div>
    </section>
  );
}
