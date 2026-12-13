"use client";

import Link from "next/link";
import { useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ArrowRight, MessageCircle } from "lucide-react";
import { HeroVideoBackground } from "./HeroVideoBackground";
import { TrustBanner } from "./TrustBanner";
import { Magnetic } from "@/components/motion/Magnetic";

gsap.registerPlugin(useGSAP);

export function HeroSection() {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set("[data-hero-el]", { clearProps: "all", autoAlpha: 1, y: 0 });
        gsap.set("[data-hero-line]", { clearProps: "all", yPercent: 0 });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const lines = gsap.utils.toArray<HTMLElement>("[data-hero-line]");
        const cta = gsap.utils.toArray<HTMLElement>("[data-hero-cta]");

        gsap.set(lines, { yPercent: 108 });
        gsap.set(cta, { autoAlpha: 0, y: 18 });

        const tl = gsap.timeline({ defaults: { ease: "power3.out" } });
        tl.to(
          lines,
          { yPercent: 0, duration: 0.82, stagger: 0.09, ease: "power4.out" },
          0.12
        ).to(cta, { autoAlpha: 1, y: 0, duration: 0.6 }, "-=0.42");
      });

      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <section
      ref={rootRef}
      id="hero-banner"
      className="relative -mt-[calc(4.75rem+env(safe-area-inset-top,0px))] flex min-h-[100svh] snap-start flex-col overflow-x-clip md:min-h-[100dvh]"
    >
      <HeroVideoBackground />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 min-h-0 items-center px-4 pt-[calc(4.75rem+0.5rem)] pb-[clamp(0.75rem,2dvh,1.25rem)] sm:px-6 lg:px-8">
        <div className="max-w-3xl py-6 sm:py-8">
          <h1 className="type-display text-foreground">
            <span className="block overflow-hidden">
              <span data-hero-line data-hero-el className="block">
                No el más caro.
              </span>
            </span>
            <span className="block overflow-hidden">
              <span data-hero-line data-hero-el className="block text-gt-yellow">
                El que te sirve.
              </span>
            </span>
          </h1>

          <div
            data-hero-cta
            data-hero-el
            className="mt-8 flex w-full flex-col gap-3 sm:mt-10 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center"
          >
            <Magnetic strength={0.22} className="w-full sm:w-auto">
              <Link
                href="/catalog"
                className="group inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gt-yellow px-6 py-3.5 text-sm font-bold tracking-tight text-gt-bg transition-[transform,background-color,box-shadow] duration-200 ease-out touch-manipulation hover:bg-gt-yellow-hover hover:shadow-[0_0_32px_rgba(255,120,0,0.4)] active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4"
              >
                Ver vitrina
                <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
              </Link>
            </Magnetic>

            <Magnetic strength={0.22} className="w-full sm:w-auto">
              <Link
                href="/advisor"
                className="group inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gt-border-accent bg-gt-bg/40 px-6 py-3.5 text-sm font-semibold tracking-tight text-foreground backdrop-blur-sm transition-[transform,border-color,background-color,box-shadow] duration-200 ease-out touch-manipulation hover:border-gt-yellow/50 hover:bg-gt-surface/80 hover:shadow-[0_0_24px_rgba(255,120,0,0.12)] active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4"
              >
                Preguntale al Inspector
                <MessageCircle className="h-4 w-4 text-gt-yellow transition-transform duration-200 ease-out group-hover:scale-105" />
              </Link>
            </Magnetic>
          </div>
        </div>
      </div>

      <TrustBanner embedded />
    </section>
  );
}
