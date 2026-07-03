"use client";

import { useEffect, useRef, useState } from "react";
import { useInView, useReducedMotion } from "framer-motion";

interface UseCountUpOptions {
  duration?: number;
  decimals?: number;
}

/**
 * Cuenta desde 0 hasta `target` cuando el elemento entra al viewport.
 * Devuelve [valor, ref] — asigna el ref al contenedor a observar.
 */
export function useCountUp(
  target: number,
  { duration = 1.5, decimals = 0 }: UseCountUpOptions = {}
) {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reduceMotion = useReducedMotion();
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (!inView) return;

    if (reduceMotion) {
      setValue(target);
      return;
    }

    let frame = 0;
    const start = performance.now();
    const totalMs = duration * 1000;

    const tick = (now: number) => {
      const progress = Math.min((now - start) / totalMs, 1);
      // ease-out cubic
      const eased = 1 - Math.pow(1 - progress, 3);
      const next = Number((eased * target).toFixed(decimals));
      setValue(next);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [inView, target, duration, decimals, reduceMotion]);

  return [value, ref] as const;
}
