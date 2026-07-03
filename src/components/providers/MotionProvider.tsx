"use client";

import { MotionConfig } from "framer-motion";

/**
 * Aplica reducedMotion="user" globalmente: Framer Motion descarta animaciones de
 * transform/layout cuando el usuario prefiere menos movimiento, conservando opacidad.
 */
export function MotionProvider({ children }: { children: React.ReactNode }) {
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
