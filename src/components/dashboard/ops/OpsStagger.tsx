"use client";

import { useRef, type ReactNode } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

interface OpsStaggerProps {
  children: ReactNode;
  className?: string;
}

/** Entrada corta de KPIs y barras. Respeta reduced-motion. */
export function OpsStagger({ children, className }: OpsStaggerProps) {
  const ref = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const root = ref.current;
      if (!root) return;

      const cards = gsap.utils.toArray<HTMLElement>("[data-ops-stagger]", root);
      const bars = gsap.utils.toArray<HTMLElement>("[data-ops-bar]", root);
      const lines = gsap.utils.toArray<SVGGeometryElement>(
        "path[data-ops-line], polyline[data-ops-line]",
        root
      );

      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(cards, { clearProps: "all", autoAlpha: 1, y: 0 });
        gsap.set(bars, { clearProps: "transform", scaleX: 1 });
        gsap.set(lines, { clearProps: "strokeDashoffset,strokeDasharray" });
      });
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        if (cards.length) {
          gsap.fromTo(
            cards,
            { autoAlpha: 0, y: 10 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.42,
              stagger: 0.045,
              ease: "power2.out",
            }
          );
        }
        if (bars.length) {
          gsap.fromTo(
            bars,
            { scaleX: 0 },
            {
              scaleX: 1,
              duration: 0.62,
              stagger: 0.04,
              ease: "power3.out",
              transformOrigin: "left center",
            }
          );
        }
        for (const line of lines) {
          const length = line.getTotalLength();
          gsap.fromTo(
            line,
            { strokeDasharray: length, strokeDashoffset: length },
            {
              strokeDashoffset: 0,
              duration: 0.9,
              ease: "power2.out",
            }
          );
        }
      });

      return () => mm.revert();
    },
    { scope: ref }
  );

  return (
    <div ref={ref} className={cn("min-w-0", className)}>
      {children}
    </div>
  );
}
