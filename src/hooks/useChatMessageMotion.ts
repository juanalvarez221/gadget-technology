"use client";

import { useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";

gsap.registerPlugin(useGSAP);

type AnimateChatMessagesOptions = {
  resetKey?: string | number;
  visibleIds?: string[];
  staggerAll?: boolean;
  /** Entrada más marcada (blur + scale). */
  punchy?: boolean;
  dependencies?: unknown[];
};

/**
 * Animación de entrada estilo WhatsApp para burbujas `[data-chat-message]`.
 */
export function useChatMessageMotion(
  containerRef: React.RefObject<HTMLElement | null>,
  options: AnimateChatMessagesOptions = {}
) {
  const animatedIds = useRef(new Set<string>());
  const lastResetKey = useRef(options.resetKey);
  const { resetKey, visibleIds, staggerAll = false, punchy = false, dependencies = [] } = options;

  useEffect(() => {
    if (lastResetKey.current !== resetKey) {
      lastResetKey.current = resetKey;
      animatedIds.current.clear();
    }
  }, [resetKey]);

  useGSAP(
    () => {
      const root = containerRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          motionOk: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const { reduceMotion } = context.conditions!;
          const nodes = gsap.utils.toArray<HTMLElement>("[data-chat-message]", root);

          const fresh = nodes.filter((el) => {
            const id = el.dataset.messageId;
            if (!id) return false;
            if (id === "typing") return true;
            if (animatedIds.current.has(id)) return false;
            animatedIds.current.add(id);
            return true;
          });

          if (!fresh.length) return;

          if (reduceMotion) {
            gsap.set(fresh, { clearProps: "transform,opacity,visibility,filter", autoAlpha: 1 });
            return;
          }

          const dateChip = root.querySelector<HTMLElement>("[data-chat-date]");
          if (dateChip && staggerAll && punchy) {
            gsap.fromTo(
              dateChip,
              { autoAlpha: 0, y: -6, scale: 0.92 },
              { autoAlpha: 1, y: 0, scale: 1, duration: 0.32, ease: "power3.out" }
            );
          }

          fresh.forEach((el, i) => {
            const fromRight = el.dataset.role === "user";
            const delay = staggerAll ? 0.12 + Math.min(i * 0.07, 0.45) : 0;

            gsap.fromTo(
              el,
              {
                autoAlpha: 0,
                y: punchy ? 16 : 10,
                x: fromRight ? (punchy ? 22 : 14) : punchy ? -22 : -14,
                scale: punchy ? 0.88 : 0.94,
                filter: punchy ? "blur(4px)" : "blur(0px)",
                transformOrigin: fromRight ? "100% 100%" : "0% 100%",
              },
              {
                autoAlpha: 1,
                y: 0,
                x: 0,
                scale: 1,
                filter: "blur(0px)",
                duration: punchy ? 0.48 : 0.34,
                delay,
                ease: "power3.out",
                overwrite: "auto",
              }
            );
          });
        }
      );

      return () => mm.revert();
    },
    {
      scope: containerRef,
      dependencies: [resetKey, visibleIds?.join(","), staggerAll, punchy, ...dependencies],
      revertOnUpdate: false,
    }
  );
}
