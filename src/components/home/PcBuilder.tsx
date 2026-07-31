"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { motion } from "framer-motion";
import { ArrowRight, Cpu, Wrench } from "lucide-react";
import { HomeViewportSection } from "@/components/home/HomeViewportSection";
import { PcChassisAssembly } from "@/components/home/PcChassisAssembly";
import { Button } from "@/components/ui/button";
import { PC_BUILD_SLOTS, type PcBuildMode } from "@/data/pcBuilder";
import { fadeUp, VIEWPORT } from "@/lib/animations";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

const PcBuilderDialog = dynamic(
  () =>
    import("@/components/home/PcBuilderDialog").then((m) => m.PcBuilderDialog),
  { ssr: false }
);

export function PcBuilder() {
  const [dialogOpen, setDialogOpen] = useState(false);
  const [initialMode, setInitialMode] = useState<PcBuildMode>("guided");
  const previewRef = useRef<HTMLDivElement>(null);

  const openSimulator = useCallback((mode: PcBuildMode) => {
    setInitialMode(mode);
    setDialogOpen(true);
  }, []);

  useEffect(() => {
    const syncHash = () => {
      if (window.location.hash === "#armar-pc") {
        openSimulator("guided");
      }
    };
    syncHash();
    window.addEventListener("hashchange", syncHash);
    return () => window.removeEventListener("hashchange", syncHash);
  }, [openSimulator]);

  useGSAP(
    () => {
      const el = previewRef.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(el.querySelector("[data-preview-chassis]"), {
          y: -6,
          duration: 2.6,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
        });
      });
      return () => mm.revert();
    },
    { scope: previewRef }
  );

  return (
    <>
      <HomeViewportSection
        id="armar-pc"
        innerClassName="max-w-7xl justify-center px-4 py-10 sm:px-6 sm:py-12 lg:px-8 lg:py-14"
        className="pc-builder-section"
      >
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={fadeUp}
          className="my-auto w-full"
        >
          <div className="pc-builder-bay animated-border relative overflow-hidden rounded-2xl border border-gt-border-accent p-5 sm:rounded-[20px] sm:p-8 lg:p-10">
            <div className="relative grid items-center gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.85fr)] lg:gap-12">
              <div className="max-w-xl">
                <p className="type-kicker text-gt-yellow">
                  {"// Constructor interactivo"}
                </p>
                <h2
                  className="mt-2 font-display font-extrabold leading-none text-foreground"
                  style={{
                    fontSize: "clamp(1.75rem, 4.2dvh, 2.75rem)",
                    letterSpacing: "-0.03em",
                  }}
                >
                  Armá tu PC como un rompecabezas
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-gt-text-secondary sm:text-base">
                  Abrí el simulador, respondé 3 preguntas sencillas y encajá cada pieza en el
                  gabinete. Si ya sabés de hardware, activá modo experto con specs y compatibilidad.
                </p>

                <ul className="mt-5 space-y-2 text-sm text-gt-text-secondary">
                  <li className="flex items-center gap-2">
                    <span className="font-mono text-xs text-gt-yellow">{PC_BUILD_SLOTS.length}</span>
                    piezas del catálogo real
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-gt-yellow">✓</span>
                    Recomendaciones según uso y presupuesto
                  </li>
                  <li className="flex items-center gap-2">
                    <span className="text-gt-yellow">✓</span>
                    Carrito y WhatsApp al terminar
                  </li>
                </ul>

                <div className="mt-8 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
                  <Button
                    type="button"
                    size="lg"
                    className="w-full sm:w-auto"
                    onClick={() => openSimulator("guided")}
                  >
                    Empezar a armar
                    <ArrowRight className="h-4 w-4" />
                  </Button>
                  <Button
                    type="button"
                    size="lg"
                    variant="outline"
                    className="w-full sm:w-auto"
                    onClick={() => openSimulator("expert")}
                  >
                    <Wrench className="h-4 w-4" />
                    Modo experto
                  </Button>
                </div>
              </div>

              <div
                ref={previewRef}
                className="relative flex flex-col items-center justify-center rounded-2xl border border-gt-yellow/20 bg-black/45 p-4 sm:p-6"
              >
                <p className="mb-3 type-kicker text-gt-text-muted">
                  Vista previa · gabinete vacío
                </p>
                <div data-preview-chassis className="w-full max-w-[240px] sm:max-w-[260px]">
                  <PcChassisAssembly
                    mode="guided"
                    selection={{}}
                    recommended={{}}
                    productsBySlot={{}}
                    activeSlot="motherboard"
                    onSelectSlot={() => openSimulator("guided")}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => openSimulator("guided")}
                  className={cn(
                    "mt-4 w-full rounded-xl border border-dashed border-gt-yellow/35 py-2.5",
                    "type-kicker text-gt-yellow",
                    "transition hover:border-gt-yellow/60 hover:bg-gt-yellow/5"
                  )}
                >
                  Tocá para abrir el simulador
                </button>
                <Cpu
                  className="pointer-events-none absolute -right-2 -top-2 h-8 w-8 text-gt-yellow/20"
                  aria-hidden
                />
              </div>
            </div>
          </div>
        </motion.div>
      </HomeViewportSection>

      <PcBuilderDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        initialMode={initialMode}
      />
    </>
  );
}
