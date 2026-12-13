/**
 * Únicos presets de motion del panel ops.
 * No inventar easings por componente. importar desde aquí.
 */

export const easeOut = [0.16, 1, 0.3, 1] as const;
export const easeInOut = [0.65, 0, 0.35, 1] as const;

export const durations = {
  micro: 0.12,
  fast: 0.18,
  base: 0.24,
  slow: 0.36,
} as const;

export const fadeSlideUp = {
  initial: { opacity: 0, y: 6 },
  animate: {
    opacity: 1,
    y: 0,
    transition: { duration: durations.base, ease: easeOut },
  },
  exit: {
    opacity: 0,
    y: -4,
    transition: { duration: durations.fast, ease: easeOut },
  },
};

export const staggerContainer = {
  animate: {
    transition: { staggerChildren: 0.035, delayChildren: 0.04 },
  },
};

export const sheetSlide = {
  initial: { x: "100%" },
  animate: {
    x: 0,
    transition: { duration: durations.base, ease: easeOut },
  },
  exit: {
    x: "100%",
    transition: { duration: durations.fast, ease: easeInOut },
  },
};

export const successFlash = {
  initial: { backgroundColor: "var(--ops-success-subtle)" },
  animate: {
    backgroundColor: "transparent",
    transition: { duration: 1.1, ease: easeOut },
  },
};

export const layoutSpring = {
  type: "spring" as const,
  stiffness: 500,
  damping: 35,
  mass: 0.9,
};

/** Colapsa duraciones cuando el usuario pide reduced motion. */
export function withMotionSafety<T extends Record<string, unknown>>(variants: T): T {
  if (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    return JSON.parse(JSON.stringify(variants), (_key, val) =>
      _key === "duration" ? 0.001 : val
    ) as T;
  }
  return variants;
}

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}
