"use client";

import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface ScrollFadeUnderlineProps {
  className?: string;
  /** Distancia de scroll (px) para completar el fade (modo página). */
  fadeDistance?: number;
  /**
   * `page`: se desvanece al scrollear desde el top (ideal para header sticky).
   * `self`: se desvanece cuando el subrayado se acerca al borde superior (chips).
   */
  mode?: "page" | "self";
}

/**
 * Subrayado activo que se retrae y desvanece con el scroll,
 * y vuelve al subir — ligado a ScrollTrigger.
 */
export function ScrollFadeUnderline({
  className,
  fadeDistance = 120,
  mode = "page",
}: ScrollFadeUnderlineProps) {
  const ref = useRef<HTMLSpanElement>(null);

  useGSAP(
    () => {
      const el = ref.current;
      if (!el) return;

      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          motionOk: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const { reduceMotion } = context.conditions!;

          gsap.set(el, { transformOrigin: "50% 50%", autoAlpha: 1, scaleX: 1 });

          const scrollTrigger =
            mode === "self"
              ? {
                  trigger: el,
                  start: "top 22%",
                  end: "top 6%",
                  scrub: reduceMotion ? false : 0.55,
                }
              : {
                  start: 0,
                  end: fadeDistance,
                  scrub: reduceMotion ? false : 0.55,
                };

          if (reduceMotion) {
            ScrollTrigger.create({
              ...(mode === "self"
                ? { trigger: el, start: "top 12%" }
                : { start: fadeDistance }),
              onEnter: () => gsap.set(el, { autoAlpha: 0 }),
              onLeaveBack: () => gsap.set(el, { autoAlpha: 1 }),
            });
            return;
          }

          gsap.fromTo(
            el,
            { autoAlpha: 1, scaleX: 1 },
            {
              autoAlpha: 0,
              scaleX: 0.28,
              ease: "none",
              scrollTrigger,
            }
          );
        }
      );

      return () => mm.revert();
    },
    { dependencies: [fadeDistance, mode] }
  );

  return <span ref={ref} aria-hidden className={cn("will-change-transform", className)} />;
}
