"use client";

import { useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Brain,
  Filter,
  GitCompareArrows,
  Headphones,
  PackagePlus,
} from "lucide-react";
import { fadeUp, staggerContainer, VIEWPORT } from "@/lib/animations";
import { InspectorAvatar } from "@/components/shared/InspectorAvatar";
import { CapabilityDemoDialog } from "@/components/home/CapabilityDemoDialog";
import { HomeViewportSection } from "@/components/home/HomeViewportSection";
import { AGENT_INVITES, AGENT_NAME } from "@/lib/constants";
import type { CapabilityId } from "@/data/capabilityDemos";
import { cn } from "@/lib/cn";
import { HintTooltip } from "@/components/ui/HintTooltip";
import { Magnetic } from "@/components/motion/Magnetic";

const capabilities: {
  label: CapabilityId;
  icon: typeof Brain;
  hint: string;
}[] = [
  {
    label: "Entender",
    icon: Brain,
    hint: "Primero el uso: software, horas y si se mueve o se queda en escritorio.",
  },
  {
    label: "Asesorar",
    icon: BadgeCheck,
    hint: "Un SKU de vitrina. No un ranking de Amazon.",
  },
  {
    label: "Comparar",
    icon: GitCompareArrows,
    hint: "Dos equipos del catálogo, lado a lado, con lo que importa para tu caso.",
  },
  {
    label: "Filtrar",
    icon: Filter,
    hint: "Presupuesto, categoría y para qué. Recorta el inventario real.",
  },
  {
    label: "Complementar",
    icon: PackagePlus,
    hint: "Base, memoria o cargador si el equipo lo pide.",
  },
  {
    label: "Atender",
    icon: Headphones,
    hint: "Si se traba, WhatsApp al local con el hilo del chat.",
  },
];

export function GadgetAdvisor() {
  const reduceMotion = useReducedMotion();
  const [activeCapability, setActiveCapability] = useState<CapabilityId | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [demoKey, setDemoKey] = useState(0);

  const handleCapabilityClick = (label: CapabilityId) => {
    if (modalOpen && activeCapability === label) {
      setDemoKey((k) => k + 1);
      return;
    }
    setActiveCapability(label);
    setDemoKey((k) => k + 1);
    setModalOpen(true);
  };

  const handleModalChange = (open: boolean) => {
    setModalOpen(open);
  };

  return (
    <>
      <HomeViewportSection
        id="inspector"
        innerClassName="max-w-7xl justify-center px-4 py-10 sm:px-6 sm:py-12 lg:px-8 lg:py-14"
      >
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={staggerContainer}
          className="my-auto w-full"
        >
          <div className="lab-card-glow animated-border relative overflow-hidden rounded-2xl border border-gt-border-accent p-4 sm:rounded-[20px] sm:p-6 lg:p-10 xl:p-12">
            <div className="blueprint-grid pointer-events-none absolute inset-0 opacity-40" aria-hidden />
            <div
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse 45% 70% at 12% 50%, rgba(255,120,0,0.07) 0%, transparent 65%)",
              }}
              aria-hidden
            />

            <div className="relative grid gap-6 sm:gap-8 md:grid-cols-2 md:items-start lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:gap-10 xl:gap-12">
              <div className="flex flex-col items-center text-center md:items-start md:text-left">
                <motion.div variants={fadeUp} className="relative">
                  <div
                    className={cn(
                      "absolute -inset-3 rounded-full border border-gt-yellow/15",
                      !reduceMotion && "inspector-fab-orbit"
                    )}
                    aria-hidden
                  />
                  <InspectorAvatar
                    size="xl"
                    className="relative h-[72px] w-[72px] shadow-[0_16px_48px_rgba(0,0,0,0.45)] sm:h-[88px] sm:w-[88px] lg:h-[96px] lg:w-[96px]"
                  />
                  <span
                    className="absolute -bottom-1 -right-1 flex items-center gap-1.5 rounded-full border border-gt-border-accent bg-gt-surface-elevated px-2 py-0.5"
                    aria-label="Inspector disponible"
                  >
                    <span className="h-1.5 w-1.5 rounded-full bg-gt-success pulse-dot" />
                    <span className="type-kicker text-gt-text-secondary">
                      Disponible
                    </span>
                  </span>
                </motion.div>

                <motion.p
                  variants={fadeUp}
                  className="mt-4 type-kicker text-gt-yellow sm:mt-6"
                >
                  Asesoría del local, en la web
                </motion.p>

                <motion.h2
                  variants={fadeUp}
                  className="mt-2 font-display font-extrabold leading-none text-foreground"
                  style={{
                    fontSize: "clamp(1.75rem, 4.5dvh, 2.75rem)",
                    letterSpacing: "-0.03em",
                  }}
                >
                  {AGENT_NAME}
                </motion.h2>

                <motion.div variants={fadeUp} className="mt-6 w-full max-w-xs sm:mt-8">
                  <Magnetic strength={0.2} className="w-full">
                    <Link
                      href="/advisor"
                      className="group inline-flex h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gt-yellow px-5 text-sm font-bold text-gt-bg transition-[transform,background-color,box-shadow] duration-200 ease-out hover:bg-gt-yellow-hover hover:shadow-[0_0_28px_rgba(255,120,0,0.35)] active:scale-[0.98] sm:h-[52px] sm:px-6"
                    >
                      {AGENT_INVITES.chat}
                      <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
                    </Link>
                  </Magnetic>
                </motion.div>
              </div>

              <div className="min-w-0">
                <motion.p
                  variants={fadeUp}
                  className="mb-3 text-center type-kicker text-gt-text-muted sm:mb-4 md:text-left"
                >
                  Tocá una para ver un ejemplo real
                </motion.p>

                <motion.div
                  variants={staggerContainer}
                  className="grid grid-cols-2 gap-2 sm:gap-2.5 md:gap-3"
                  role="list"
                >
                  {capabilities.map(({ label, icon: Icon, hint }) => {
                    const isActive = modalOpen && activeCapability === label;
                    return (
                      <motion.div key={label} variants={fadeUp} role="listitem">
                        <div className="relative">
                          <button
                            type="button"
                            aria-haspopup="dialog"
                            aria-expanded={isActive}
                            aria-label={`Ver ejemplo de ${label}`}
                            onClick={() => handleCapabilityClick(label)}
                            className={cn(
                              "group relative min-h-[44px] w-full cursor-pointer overflow-hidden rounded-xl border px-3 py-3.5 text-left transition-[border-color,background-color,box-shadow] duration-200 ease-out sm:px-4 sm:py-4 md:px-5 md:py-5",
                              isActive
                                ? "border-gt-yellow bg-gt-yellow-glow shadow-[0_0_24px_rgba(255,120,0,0.1)]"
                                : "border-gt-border bg-gt-bg/60 hover:border-gt-border-accent hover:bg-gt-surface-elevated/80 hover:shadow-[0_0_24px_rgba(255,120,0,0.06)]"
                            )}
                          >
                            <div
                              className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100"
                              style={{
                                background:
                                  "radial-gradient(ellipse 80% 60% at 0% 0%, rgba(255,120,0,0.06), transparent 70%)",
                              }}
                              aria-hidden
                            />
                            <Icon
                              className="relative h-4 w-4 shrink-0 text-gt-yellow transition-transform duration-200 ease-out group-hover:scale-110"
                              strokeWidth={1.75}
                              aria-hidden
                            />
                            <p
                              className={cn(
                                "relative mt-2 font-display text-sm font-bold tracking-tight sm:mt-3 sm:text-base md:text-lg",
                                isActive ? "text-gt-yellow" : "text-foreground"
                              )}
                            >
                              {label}
                            </p>
                          </button>
                          <span className="absolute right-2 top-2 z-10">
                            <HintTooltip title={label} hint={hint} side="top" />
                          </span>
                        </div>
                      </motion.div>
                    );
                  })}
                </motion.div>

                <motion.p
                  variants={fadeUp}
                  className="mt-4 text-center type-kicker text-gt-text-muted sm:text-xs md:text-left"
                >
                  Es el mismo Inspector del chat, con un recorte de conversación
                </motion.p>
              </div>
            </div>
          </div>
        </motion.div>
      </HomeViewportSection>

      <CapabilityDemoDialog
        open={modalOpen}
        onOpenChange={handleModalChange}
        capability={activeCapability}
        demoKey={demoKey}
      />
    </>
  );
}
