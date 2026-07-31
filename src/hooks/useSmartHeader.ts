"use client";

import { useEffect, useRef, useState } from "react";

const SCROLL_STYLE_THRESHOLD = 20;
const SCROLL_DELTA_MIN = 5;
const TOP_ALWAYS_VISIBLE = 16;

interface SmartHeaderState {
  visible: boolean;
  scrolled: boolean;
  inHero: boolean;
}

export function useSmartHeader(isHome: boolean): SmartHeaderState {
  const [visible, setVisible] = useState(true);
  const [scrolled, setScrolled] = useState(false);
  const [inHero, setInHero] = useState(isHome);
  const lastScrollY = useRef(0);
  const ticking = useRef(false);

  useEffect(() => {
    const update = () => {
      const scrollY = window.scrollY;
      const delta = scrollY - lastScrollY.current;

      setScrolled(scrollY > SCROLL_STYLE_THRESHOLD);

      const hero = isHome ? document.getElementById("hero-banner") : null;
      const heroBottom = hero?.getBoundingClientRect().bottom ?? 0;
      const inHeroNow = isHome && heroBottom > 0;

      setInHero(inHeroNow);

      if (scrollY <= TOP_ALWAYS_VISIBLE || inHeroNow) {
        setVisible(true);
      } else if (delta < -SCROLL_DELTA_MIN) {
        setVisible(true);
      } else if (delta > SCROLL_DELTA_MIN) {
        setVisible(false);
      }

      lastScrollY.current = scrollY;
      ticking.current = false;
    };

    const onScroll = () => {
      if (!ticking.current) {
        ticking.current = true;
        requestAnimationFrame(update);
      }
    };

    lastScrollY.current = window.scrollY;
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll, { passive: true });

    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [isHome]);

  return { visible, scrolled, inHero };
}
