"use client";

import { useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import { Bot, ArrowRight, CheckCircle, Shield, Clock } from "lucide-react";
import { fadeUp, staggerContainer, VIEWPORT } from "@/lib/animations";

const chips = ["Gaming", "Home office", "Diseño gráfico", "Edición de video", "Estudiante"];

const capabilities = [
  "Comparar specs entre modelos similares",
  "Filtrar por presupuesto y uso real",
  "Identificar el mejor momento para comprar",
  "Elegir periféricos compatibles",
];

export function GadgetAdvisor() {
  const [active, setActive] = useState<string | null>(null);

  return (
    <section className="relative z-10 px-4 py-20 sm:px-6 lg:px-8">
      <motion.div
        initial="hidden"
        whileInView="visible"
        viewport={VIEWPORT}
        variants={staggerContainer}
        className="mx-auto max-w-7xl"
      >
        <div className="relative overflow-hidden rounded-[20px] border border-gt-border-accent bg-gt-surface p-8 sm:p-12 lg:p-[60px]">
          {/* Fondo decorativo interno */}
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "radial-gradient(ellipse 50% 80% at 100% 50%, rgba(245,196,0,0.05) 0%, transparent 60%)",
            }}
            aria-hidden
          />

          {/* Watermark lupa + radar */}
          <svg
            className="pointer-events-none absolute -bottom-10 -right-10 h-[280px] w-[280px] select-none text-gt-yellow opacity-[0.04]"
            viewBox="0 0 100 100"
            fill="none"
            aria-hidden
          >
            <circle cx="44" cy="44" r="30" stroke="currentColor" strokeWidth="3" />
            <circle cx="44" cy="44" r="20" stroke="currentColor" strokeWidth="1.5" />
            <path d="M44 8v72M8 44h72" stroke="currentColor" strokeWidth="1" />
            <path d="M66 66l26 26" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
          </svg>

          <div className="relative grid gap-10 lg:grid-cols-[1.65fr_1fr]">
            {/* Columna izquierda */}
            <div>
              <motion.div
                variants={fadeUp}
                className="inline-flex items-center gap-2 rounded-full border border-gt-border-accent bg-gt-yellow-glow px-3.5 py-1"
              >
                <Bot className="h-3.5 w-3.5 text-gt-yellow" />
                <span className="font-mono text-[11px] text-gt-yellow">
                  Gadget — Tu asesor tecnológico
                </span>
              </motion.div>

              <motion.h2
                variants={fadeUp}
                className="mt-5 font-display text-[2.2rem] font-bold leading-[1.1] text-foreground"
              >
                Dinos para qué lo necesitas.
                <br />
                <span className="text-gt-yellow">Gadget filtra el ruido.</span>
              </motion.h2>

              <motion.p
                variants={fadeUp}
                className="mt-4 max-w-[420px] text-gt-text-secondary"
              >
                No un chatbot. No un formulario. Una conversación directa para que elijas con
                criterio y sin arrepentimientos.
              </motion.p>

              {/* Input simulado */}
              <motion.div variants={fadeUp} className="relative mt-6 max-w-xl">
                <input
                  type="text"
                  readOnly
                  placeholder="¿Para qué usarás el equipo? Ej: diseño, gaming, home office..."
                  aria-label="Describe para qué usarás el equipo"
                  className="h-[52px] w-full rounded-[10px] border border-gt-border bg-gt-bg pl-4 pr-[170px] text-sm text-foreground outline-none transition-colors placeholder:text-gt-text-muted focus-visible:border-gt-border-accent"
                />
                <Link
                  href="/advisor"
                  className="absolute right-1 top-1 inline-flex h-[44px] cursor-pointer items-center gap-1.5 rounded-lg bg-gt-yellow px-4 font-bold text-gt-bg transition-all duration-200 hover:bg-gt-yellow-hover hover:shadow-[0_0_20px_rgba(245,196,0,0.4)]"
                >
                  Preguntar a Gadget
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </motion.div>

              <motion.p variants={fadeUp} className="mt-3 text-xs text-gt-text-muted">
                Sin registros. Sin spam. Gadget responde en minutos.
              </motion.p>

              {/* Chips */}
              <motion.div variants={fadeUp} className="mt-5 flex flex-wrap gap-2">
                {chips.map((chip) => {
                  const isActive = active === chip;
                  return (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setActive(isActive ? null : chip)}
                      className={`cursor-pointer rounded-full border px-3.5 py-1.5 text-xs transition-all duration-150 ${
                        isActive
                          ? "border-gt-yellow bg-gt-yellow-glow text-gt-yellow"
                          : "border-gt-border text-gt-text-secondary hover:border-gt-border-accent hover:bg-gt-yellow-ultra hover:text-gt-yellow"
                      }`}
                    >
                      {chip}
                    </button>
                  );
                })}
              </motion.div>
            </div>

            {/* Columna derecha */}
            <motion.div variants={fadeUp}>
              <p className="text-sm font-medium text-gt-text-secondary">Gadget puede ayudarte a:</p>
              <ul className="mt-4 space-y-3">
                {capabilities.map((c) => (
                  <li key={c} className="flex items-start gap-2.5">
                    <CheckCircle className="mt-0.5 h-4 w-4 shrink-0 text-gt-yellow" />
                    <span className="text-sm text-foreground">{c}</span>
                  </li>
                ))}
              </ul>

              <div className="my-5 border-t border-gt-border" />

              <div className="space-y-2.5">
                <p className="flex items-center gap-2 text-xs text-gt-text-secondary">
                  <Shield className="h-4 w-4 shrink-0" />
                  Asesoría sin costo adicional
                </p>
                <p className="flex items-center gap-2 text-xs text-gt-text-secondary">
                  <Clock className="h-4 w-4 shrink-0" />
                  Respuesta en menos de 1 hora
                </p>
              </div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </section>
  );
}
