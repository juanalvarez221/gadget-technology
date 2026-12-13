"use client";

import { useEffect } from "react";

const HEADER_OFFSET = "calc(4.75rem + env(safe-area-inset-top, 0px))";

/**
 * Home scroll UX:
 * - scroll-padding para que el header fijo no tape secciones
 * - snap proximity solo en viewport táctil / angosto (donde las secciones son 100dvh)
 * - limpia todo al desmontar
 */
export function HomeSnapScroll() {
  useEffect(() => {
    const root = document.documentElement;
    const previous = {
      scrollSnapType: root.style.scrollSnapType,
      scrollPaddingTop: root.style.scrollPaddingTop,
      scrollBehavior: root.style.scrollBehavior,
    };

    root.style.scrollPaddingTop = HEADER_OFFSET;

    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const compact = window.matchMedia("(max-width: 1023px)").matches;

    if (!reduce) {
      // Ya hay scroll-behavior: smooth en globals; no forzar de nuevo (evita pelear con snap).
      if (compact) {
        root.style.scrollSnapType = "y proximity";
      }
    }

    const onChange = () => {
      const nowCompact = window.matchMedia("(max-width: 1023px)").matches;
      const nowReduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      root.style.scrollSnapType =
        !nowReduce && nowCompact ? "y proximity" : previous.scrollSnapType || "";
    };

    const mqCompact = window.matchMedia("(max-width: 1023px)");
    const mqReduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    mqCompact.addEventListener("change", onChange);
    mqReduce.addEventListener("change", onChange);

    return () => {
      mqCompact.removeEventListener("change", onChange);
      mqReduce.removeEventListener("change", onChange);
      root.style.scrollSnapType = previous.scrollSnapType;
      root.style.scrollPaddingTop = previous.scrollPaddingTop;
      root.style.scrollBehavior = previous.scrollBehavior;
    };
  }, []);

  return null;
}
