"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import type { Product } from "@/data/products";
import {
  PC_BUILD_SLOTS,
  type PcBuildMode,
  type PcBuildSlot,
} from "@/data/pcBuilder";
import type { BuildSelection } from "@/lib/pcBuildEngine";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

/** Geometría de piezas tipo rompecabezas dentro del gabinete (viewBox 320×420) */
const SLOT_GEOMETRY: Record<
  PcBuildSlot,
  { x: number; y: number; w: number; h: number; label: string; rx?: number }
> = {
  motherboard: { x: 48, y: 58, w: 168, h: 198, label: "BOARD", rx: 6 },
  gpu: { x: 58, y: 168, w: 148, h: 52, label: "GPU", rx: 4 },
  ram: { x: 230, y: 72, w: 42, h: 118, label: "RAM", rx: 3 },
  storage: { x: 230, y: 208, w: 42, h: 42, label: "SSD", rx: 3 },
  psu: { x: 48, y: 300, w: 224, h: 58, label: "PSU", rx: 5 },
};

interface PcChassisAssemblyProps {
  mode?: PcBuildMode;
  selection: BuildSelection;
  recommended?: BuildSelection;
  productsBySlot: Partial<Record<PcBuildSlot, Product>>;
  activeSlot: PcBuildSlot;
  onSelectSlot: (slot: PcBuildSlot) => void;
  className?: string;
}

export function PcChassisAssembly({
  mode = "guided",
  selection,
  recommended = {},
  productsBySlot,
  activeSlot,
  onSelectSlot,
  className,
}: PcChassisAssemblyProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const prevFilled = useRef<Set<string>>(new Set());

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        gsap.to(root.querySelectorAll("[data-float]"), {
          y: "+=6",
          duration: 2.4,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
          stagger: { each: 0.35, from: "random" },
        });
        gsap.to(root.querySelector("[data-scan]"), {
          y: 360,
          duration: 4.5,
          repeat: -1,
          ease: "none",
          opacity: 0.35,
        });
        gsap.to(root.querySelector(`[data-active-pulse="${activeSlot}"]`), {
          opacity: 0.55,
          duration: 1.1,
          yoyo: true,
          repeat: -1,
          ease: "sine.inOut",
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [activeSlot] }
  );

  // Snap-in cuando una pieza se llena
  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    const newlyFilled: string[] = [];
    for (const slot of PC_BUILD_SLOTS) {
      const slug = selection[slot.id];
      const wasFilled = prevFilled.current.has(slot.id);
      const isFilled = Boolean(slug);
      if (isFilled && !wasFilled) newlyFilled.push(slot.id);
      if (!isFilled && wasFilled) prevFilled.current.delete(slot.id);
      if (isFilled) prevFilled.current.add(slot.id);
    }

    if (!newlyFilled.length) return;
    const mm = window.matchMedia("(prefers-reduced-motion: no-preference)");
    if (!mm.matches) return;

    newlyFilled.forEach((id, i) => {
      const piece = root.querySelector(`[data-piece="${id}"]`);
      const flash = root.querySelector(`[data-flash="${id}"]`);
      if (piece) {
        gsap.fromTo(
          piece,
          { scale: 0.86, autoAlpha: 0, y: -16, transformOrigin: "50% 50%" },
          {
            scale: 1,
            autoAlpha: 1,
            y: 0,
            duration: 0.46,
            delay: i * 0.08,
            ease: "back.out(1.55)",
          }
        );
      }
      if (flash) {
        gsap.fromTo(
          flash,
          { autoAlpha: 0.65 },
          { autoAlpha: 0, duration: 0.65, delay: i * 0.08, ease: "power2.out" }
        );
      }
    });
  }, [selection]);

  const filledRatio =
    PC_BUILD_SLOTS.filter((s) => selection[s.id]).length / PC_BUILD_SLOTS.length;

  return (
    <div
      ref={rootRef}
      className={cn(
        "pc-chassis-stage relative flex aspect-[4/5] w-full max-w-[320px] items-center justify-center sm:max-w-none sm:aspect-auto sm:h-full sm:min-h-[280px]",
        className
      )}
      aria-hidden={false}
      aria-label="Vista del armado del PC"
    >
      {/* Piezas flotantes decorativas (rompecabezas) */}
      <svg
        className="pointer-events-none absolute -left-3 top-6 h-10 w-10 text-gt-yellow/25 sm:h-12 sm:w-12"
        viewBox="0 0 40 40"
        data-float
        aria-hidden
      >
        <path
          fill="currentColor"
          d="M8 14h8v-3a3 3 0 116 0v3h8v8h-3a3 3 0 110 6h3v8H22v-3a3 3 0 10-6 0v3H8V28h3a3 3 0 110-6H8V14z"
        />
      </svg>
      <svg
        className="pointer-events-none absolute -right-2 bottom-16 h-8 w-8 text-gt-yellow/20"
        viewBox="0 0 40 40"
        data-float
        aria-hidden
      >
        <path
          fill="currentColor"
          d="M8 14h8v-3a3 3 0 116 0v3h8v8h-3a3 3 0 110 6h3v8H22v-3a3 3 0 10-6 0v3H8V28h3a3 3 0 110-6H8V14z"
        />
      </svg>

      <svg
        viewBox="0 0 320 420"
        className="relative z-[1] h-full w-full drop-shadow-[0_24px_48px_rgba(0,0,0,0.55)]"
        role="img"
      >
        <defs>
          <linearGradient id="chassis-metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#1c1c22" />
            <stop offset="45%" stopColor="#121216" />
            <stop offset="100%" stopColor="#0a0a0c" />
          </linearGradient>
          <linearGradient id="chassis-glass" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="rgba(245,196,0,0.06)" />
            <stop offset="100%" stopColor="rgba(8,8,9,0.2)" />
          </linearGradient>
          <linearGradient id="slot-empty" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="rgba(245,196,0,0.04)" />
            <stop offset="100%" stopColor="rgba(245,196,0,0.01)" />
          </linearGradient>
          <filter id="slot-glow" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
          <clipPath id="bay-clip">
            <rect x="36" y="36" width="248" height="340" rx="10" />
          </clipPath>
          {PC_BUILD_SLOTS.map((s) => {
            const g = SLOT_GEOMETRY[s.id];
            return (
              <clipPath key={`clip-${s.id}`} id={`piece-clip-${s.id}`}>
                <rect x={g.x} y={g.y} width={g.w} height={g.h} rx={g.rx ?? 4} />
              </clipPath>
            );
          })}
        </defs>

        {/* Gabinete exterior */}
        <rect
          x="22"
          y="22"
          width="276"
          height="376"
          rx="14"
          fill="url(#chassis-metal)"
          stroke="rgba(245,196,0,0.22)"
          strokeWidth="1.5"
        />
        {/* Bisagra / frente */}
        <rect
          x="22"
          y="22"
          width="14"
          height="376"
          rx="4"
          fill="#0d0d10"
          stroke="rgba(245,196,0,0.12)"
          strokeWidth="1"
        />
        {/* Ventana vidrio */}
        <rect
          x="36"
          y="36"
          width="248"
          height="340"
          rx="10"
          fill="url(#chassis-glass)"
          stroke="rgba(245,196,0,0.14)"
          strokeWidth="1"
        />

        {/* Tray PCB sutil */}
        <g clipPath="url(#bay-clip)" opacity="0.35">
          <path
            d="M50 80h140M50 110h90M50 140h120M70 60v220"
            stroke="rgba(245,196,0,0.25)"
            strokeWidth="0.6"
            fill="none"
          />
          <circle cx="70" cy="80" r="2.2" fill="rgba(245,196,0,0.3)" />
          <circle cx="70" cy="140" r="2.2" fill="rgba(245,196,0,0.3)" />
        </g>

        {/* Scan line */}
        <g clipPath="url(#bay-clip)">
          <rect
            data-scan
            x="36"
            y="36"
            width="248"
            height="18"
            fill="url(#chassis-glass)"
            opacity="0.4"
          />
        </g>

        {/* Power glow according to fill */}
        <rect
          x="28"
          y="388"
          width={12 + filledRatio * 40}
          height="4"
          rx="2"
          fill="#F5C400"
          opacity={0.25 + filledRatio * 0.55}
        />

        {PC_BUILD_SLOTS.map((slot) => {
          const g = SLOT_GEOMETRY[slot.id];
          const filled = Boolean(selection[slot.id]);
          const product = productsBySlot[slot.id];
          const active = activeSlot === slot.id;
          const ghostRecommended =
            mode === "guided" && !filled && Boolean(recommended[slot.id]);

          return (
            <g key={slot.id}>
              {/* Hit target */}
              <rect
                x={g.x - 2}
                y={g.y - 2}
                width={g.w + 4}
                height={g.h + 4}
                rx={(g.rx ?? 4) + 1}
                fill="transparent"
                className="cursor-pointer"
                onClick={() => onSelectSlot(slot.id)}
              >
                <title>{slot.label}</title>
              </rect>

              {/* Active pulse ring */}
              {active && !filled && (
                <rect
                  data-active-pulse={slot.id}
                  x={g.x - 3}
                  y={g.y - 3}
                  width={g.w + 6}
                  height={g.h + 6}
                  rx={(g.rx ?? 4) + 2}
                  fill="none"
                  stroke="rgba(245,196,0,0.5)"
                  strokeWidth="1.5"
                  className="pointer-events-none"
                  opacity="0.35"
                />
              )}

              {/* Ghost recommended */}
              {ghostRecommended && (
                <rect
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  rx={g.rx ?? 4}
                  fill="rgba(245,196,0,0.03)"
                  stroke="rgba(245,196,0,0.35)"
                  strokeWidth="1"
                  strokeDasharray="3 3"
                  className="pointer-events-none"
                />
              )}

              {/* Empty bay / socket */}
              <rect
                x={g.x}
                y={g.y}
                width={g.w}
                height={g.h}
                rx={g.rx ?? 4}
                fill={filled ? "rgba(245,196,0,0.06)" : "url(#slot-empty)"}
                stroke={
                  active
                    ? "rgba(245,196,0,0.85)"
                    : filled
                      ? "rgba(34,197,94,0.45)"
                      : "rgba(245,196,0,0.28)"
                }
                strokeWidth={active ? 1.8 : 1}
                strokeDasharray={filled ? undefined : "5 4"}
                filter={active ? "url(#slot-glow)" : undefined}
                className="pointer-events-none"
              />

              {/* Puzzle tabs on empty slots */}
              {!filled && (
                <g className="pointer-events-none" opacity="0.45">
                  <circle
                    cx={g.x + g.w / 2}
                    cy={g.y - 1}
                    r="4"
                    fill="none"
                    stroke="rgba(245,196,0,0.4)"
                    strokeWidth="1"
                  />
                </g>
              )}

              {/* Flash on snap */}
              <rect
                data-flash={slot.id}
                x={g.x}
                y={g.y}
                width={g.w}
                height={g.h}
                rx={g.rx ?? 4}
                fill="rgba(245,196,0,0.35)"
                opacity="0"
                className="pointer-events-none"
              />

              {/* Filled piece */}
              <g
                data-piece={slot.id}
                className="pointer-events-none"
                style={{ opacity: filled ? 1 : 0 }}
              >
                {product && (
                  <image
                    href={product.image}
                    x={g.x + 4}
                    y={g.y + 4}
                    width={g.w - 8}
                    height={g.h - 8}
                    preserveAspectRatio="xMidYMid meet"
                    clipPath={`url(#piece-clip-${slot.id})`}
                    opacity="0.92"
                  />
                )}
                <rect
                  x={g.x}
                  y={g.y}
                  width={g.w}
                  height={g.h}
                  rx={g.rx ?? 4}
                  fill="rgba(8,8,9,0.15)"
                  stroke="rgba(245,196,0,0.35)"
                  strokeWidth="1"
                />
              </g>

              <text
                x={g.x + 8}
                y={g.y + 14}
                fill={
                  filled
                    ? "rgba(245,196,0,0.55)"
                    : active
                      ? "rgba(245,196,0,0.9)"
                      : "rgba(154,154,166,0.65)"
                }
                fontSize="8"
                fontFamily="ui-monospace, monospace"
                letterSpacing="0.12em"
                className="pointer-events-none select-none"
              >
                {g.label}
              </text>
            </g>
          );
        })}

        {/* Etiqueta taller */}
        <text
          x="160"
          y="408"
          textAnchor="middle"
          fill="rgba(154,154,166,0.55)"
          fontSize="7"
          fontFamily="ui-monospace, monospace"
          letterSpacing="0.18em"
        >
          {mode === "guided" ? "ENCAJÁ CADA PIEZA" : "BAY · ENSAMBLAJE"}
        </text>
      </svg>

      {/* Luz ambiental superior */}
      <div
        className="pointer-events-none absolute -top-4 left-1/2 h-20 w-40 -translate-x-1/2 rounded-full bg-gt-yellow/15 blur-2xl"
        aria-hidden
      />
    </div>
  );
}
