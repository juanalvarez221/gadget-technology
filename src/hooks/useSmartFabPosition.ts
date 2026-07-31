"use client";

import { useEffect, useState } from "react";

const FAB_WIDTH = 88;
const FAB_HEIGHT = 88;
const BASE_BOTTOM = 32;
const BASE_RIGHT = 20;
const TRUST_BANNER_GAP = 12;

export interface SmartFabPosition {
  bottom: number;
  right: number;
  hidden: boolean;
}

/** Cinta animada del hero — único obstáculo que eleva el FAB */
const HERO_TRUST_SELECTOR = '[data-fab-avoid="hero-trust"]';

function isModalOpen() {
  return Boolean(
    document.querySelector(
      '[role="dialog"][data-state="open"], [data-radix-dialog-overlay][data-state="open"]'
    )
  );
}

function isMobileNavOpen() {
  return Boolean(document.querySelector('[data-fab-avoid="cover"]'));
}

function computeTrustBannerLift(
  fabLeft: number,
  fabRight: number,
  baseBottom: number,
  viewportHeight: number
) {
  const banner = document.querySelector<HTMLElement>(HERO_TRUST_SELECTOR);
  if (!banner) return baseBottom;

  const rect = banner.getBoundingClientRect();
  if (rect.height <= 0 || rect.width <= 0) return baseBottom;

  if (rect.bottom <= 0 || rect.top >= viewportHeight) return baseBottom;

  const fabTop = viewportHeight - baseBottom - FAB_HEIGHT;
  const fabBottom = viewportHeight - baseBottom;
  const horizontalOverlap = rect.right > fabLeft && rect.left < fabRight;
  const verticalOverlap = rect.top < fabBottom && rect.bottom > fabTop;

  if (!horizontalOverlap || !verticalOverlap) return baseBottom;

  return Math.max(baseBottom, viewportHeight - rect.top + TRUST_BANNER_GAP);
}

function computeFabPosition(): SmartFabPosition {
  if (typeof window === "undefined") {
    return { bottom: BASE_BOTTOM, right: BASE_RIGHT, hidden: false };
  }

  const viewportWidth = window.innerWidth;
  const viewportHeight = window.innerHeight;
  const fabLeft = viewportWidth - BASE_RIGHT - FAB_WIDTH;
  const fabRight = viewportWidth - BASE_RIGHT;

  const hidden = isModalOpen() || isMobileNavOpen();
  const bottom = computeTrustBannerLift(fabLeft, fabRight, BASE_BOTTOM, viewportHeight);

  return { bottom, right: BASE_RIGHT, hidden };
}

export function useSmartFabPosition(): SmartFabPosition {
  const [position, setPosition] = useState<SmartFabPosition>({
    bottom: BASE_BOTTOM,
    right: BASE_RIGHT,
    hidden: false,
  });

  useEffect(() => {
    let frame = 0;

    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        setPosition(computeFabPosition());
      });
    };

    update();

    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update, { passive: true });

    const trustBanner = document.querySelector(HERO_TRUST_SELECTOR);
    const resizeObserver = trustBanner ? new ResizeObserver(update) : null;
    if (trustBanner) resizeObserver?.observe(trustBanner);

    const hero = document.getElementById("hero-banner");
    const heroObserver = hero ? new ResizeObserver(update) : null;
    if (hero) heroObserver?.observe(hero);

    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
      resizeObserver?.disconnect();
      heroObserver?.disconnect();
    };
  }, []);

  return position;
}
