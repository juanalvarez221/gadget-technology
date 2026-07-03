"use client";

import { motion, useReducedMotion } from "framer-motion";
import { Cpu, HardDrive, CircuitBoard, CheckCircle } from "lucide-react";

function CornerBracket({ className }: { className?: string }) {
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      className={className}
      aria-hidden
    >
      <path d="M1 7V1h6" stroke="#F5C400" strokeWidth="1.5" strokeLinecap="round" opacity="0.6" />
    </svg>
  );
}

const specBadges = [
  { icon: Cpu, label: "RAM: 16GB DDR5", pos: "left-3 top-14 sm:left-5", delay: 0.8, accent: false },
  { icon: HardDrive, label: "SSD: 512GB NVMe", pos: "right-3 top-14 sm:right-5", delay: 1.0, accent: false },
  { icon: CircuitBoard, label: "GPU: RTX 4060", pos: "bottom-5 left-3 sm:left-5", delay: 1.2, accent: false },
  { icon: CheckCircle, label: "ANALIZADO", pos: "bottom-5 right-3 sm:right-5", delay: 1.4, accent: true },
];

export function HeroVisual() {
  const reduceMotion = useReducedMotion();

  return (
    <div className="relative w-full" style={{ aspectRatio: "4 / 3" }}>
      <div className="relative h-full w-full overflow-hidden rounded-2xl border border-[rgba(245,196,0,0.15)] bg-gt-surface/80 backdrop-blur-md">
        {/* Corner brackets */}
        <CornerBracket className="absolute left-2 top-2" />
        <CornerBracket className="absolute right-2 top-2 rotate-90" />
        <CornerBracket className="absolute bottom-2 right-2 rotate-180" />
        <CornerBracket className="absolute bottom-2 left-2 -rotate-90" />

        {/* Header del panel */}
        <div className="flex items-center justify-between border-b border-[rgba(245,196,0,0.1)] bg-gt-yellow-glow px-4 py-2.5">
          <span className="font-mono text-[11px] tracking-wide text-gt-yellow">
            GADGET // ANÁLISIS v2.1
          </span>
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-gt-error" />
            <span className="h-2 w-2 rounded-full bg-gt-yellow" />
            <span className="h-2 w-2 rounded-full bg-gt-success" />
          </div>
        </div>

        {/* Cuerpo */}
        <div className="relative flex h-[calc(100%-2.75rem)] items-center justify-center">
          <div className="absolute inset-0 blueprint-grid opacity-20" aria-hidden />

          {/* Producto destacado (placeholder SVG tipo laptop) */}
          <motion.div
            variants={reduceMotion ? undefined : { animate: { y: [0, -10, 0] } }}
            animate={reduceMotion ? undefined : "animate"}
            transition={reduceMotion ? undefined : { duration: 3, repeat: Infinity, ease: "easeInOut" }}
            className="relative z-10"
          >
            <svg width="180" height="130" viewBox="0 0 180 130" fill="none" aria-hidden>
              <rect x="34" y="14" width="112" height="74" rx="6" stroke="#F5C400" strokeWidth="2" opacity="0.85" />
              <rect x="42" y="22" width="96" height="58" rx="2" fill="rgba(245,196,0,0.06)" />
              <path d="M28 88h124l10 18H18z" fill="#16161A" stroke="#1E1E24" strokeWidth="1.5" />
              <rect x="78" y="94" width="24" height="4" rx="2" fill="#252530" />
              <circle cx="90" cy="51" r="12" stroke="#F5C400" strokeWidth="1.5" opacity="0.5" />
              <circle cx="90" cy="51" r="4" fill="#F5C400" className="pulse-soft" />
            </svg>
          </motion.div>

          {/* Scan line animada */}
          {!reduceMotion && (
            <motion.div
              className="pointer-events-none absolute left-0 right-0 h-0.5"
              style={{ background: "rgba(245,196,0,0.4)", boxShadow: "0 0 10px rgba(245,196,0,0.5)" }}
              initial={{ top: "0%" }}
              animate={{ top: ["0%", "100%"] }}
              transition={{ duration: 2.5, repeat: Infinity, ease: "linear" }}
            />
          )}

          {/* Fichas de spec flotantes */}
          {specBadges.map((b) => (
            <motion.div
              key={b.label}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ delay: b.delay, duration: 0.4 }}
              className={`absolute z-20 flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 ${b.pos} ${
                b.accent
                  ? "border-[rgba(245,196,0,0.4)] bg-gt-yellow-glow"
                  : "border-[rgba(245,196,0,0.25)] bg-gt-surface/95"
              }`}
            >
              <b.icon className="h-3.5 w-3.5 text-gt-yellow" />
              <span
                className={`font-mono text-[11px] ${
                  b.accent ? "font-bold text-gt-yellow" : "text-gt-text-primary"
                }`}
              >
                {b.label}
                {b.accent && " ✓"}
              </span>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}
