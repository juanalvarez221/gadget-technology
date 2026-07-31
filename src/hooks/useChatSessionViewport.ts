"use client";

import { useEffect, useState } from "react";

/** Compact = phone / small tablet portrait — chat session goes edge-to-edge. */
const COMPACT_MQ = "(max-width: 767px)";

export interface ChatSessionViewport {
  /** Full-bleed chat session (mobile). */
  isFullscreenSession: boolean;
  /** Visual viewport height in px (updates with mobile keyboard). */
  viewportHeight: number;
}

function readViewport(): ChatSessionViewport {
  if (typeof window === "undefined") {
    return { isFullscreenSession: false, viewportHeight: 800 };
  }
  const vv = window.visualViewport;
  return {
    isFullscreenSession: window.matchMedia(COMPACT_MQ).matches,
    viewportHeight: Math.round(vv?.height ?? window.innerHeight),
  };
}

/**
 * Layout signal for Inspector chat sessions:
 * compact viewports get a true full-screen session; height tracks the
 * visual viewport so the composer stays above the soft keyboard.
 */
export function useChatSessionViewport(): ChatSessionViewport {
  const [state, setState] = useState<ChatSessionViewport>(() => readViewport());

  useEffect(() => {
    const mq = window.matchMedia(COMPACT_MQ);
    const update = () => setState(readViewport());

    update();
    mq.addEventListener("change", update);
    window.addEventListener("resize", update, { passive: true });
    window.visualViewport?.addEventListener("resize", update);
    window.visualViewport?.addEventListener("scroll", update);

    return () => {
      mq.removeEventListener("change", update);
      window.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("resize", update);
      window.visualViewport?.removeEventListener("scroll", update);
    };
  }, []);

  return state;
}

/** Locks document scroll while a fullscreen chat session is open. */
export function useLockBodyScroll(locked: boolean) {
  useEffect(() => {
    if (!locked) return;
    const html = document.documentElement;
    const body = document.body;
    const prevHtml = html.style.overflow;
    const prevBody = body.style.overflow;
    const prevTouch = body.style.touchAction;
    html.style.overflow = "hidden";
    body.style.overflow = "hidden";
    body.style.touchAction = "none";
    return () => {
      html.style.overflow = prevHtml;
      body.style.overflow = prevBody;
      body.style.touchAction = prevTouch;
    };
  }, [locked]);
}
