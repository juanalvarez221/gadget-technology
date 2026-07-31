"use client";

import Link from "next/link";
import { motion } from "framer-motion";
import { ArrowRight, MessageCircle } from "lucide-react";
import { fadeUp, staggerContainer } from "@/lib/animations";
import { HeroVideoBackground } from "./HeroVideoBackground";
import { TrustBanner } from "./TrustBanner";

export function HeroSection() {
  return (
    <section
      id="hero-banner"
      className="relative -mt-[calc(4.75rem+env(safe-area-inset-top,0px))] flex min-h-[100svh] flex-col overflow-x-clip md:min-h-[100dvh]"
    >
      <HeroVideoBackground />

      <div className="relative z-10 mx-auto flex w-full max-w-7xl flex-1 min-h-0 items-center px-4 pt-[calc(4.75rem+0.5rem)] pb-[clamp(0.75rem,2dvh,1.25rem)] sm:px-6 lg:px-8">
        <motion.div
          initial="hidden"
          animate="visible"
          variants={staggerContainer}
          className="max-w-3xl py-6 sm:py-8"
        >
          <motion.h1 variants={fadeUp} className="type-display text-foreground">
            El gadget <span className="text-gt-yellow">correcto</span> lo cambia todo.
          </motion.h1>

          <motion.div
            variants={fadeUp}
            className="mt-8 flex w-full flex-col gap-3 sm:mt-10 sm:w-auto sm:flex-row sm:flex-wrap sm:items-center"
          >
            <Link
              href="/catalog"
              className="group inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-gt-yellow px-6 py-3.5 text-sm font-bold tracking-tight text-gt-bg transition-[transform,background-color,box-shadow] duration-200 ease-out touch-manipulation hover:bg-gt-yellow-hover hover:shadow-[0_0_32px_rgba(245,196,0,0.4)] active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4"
            >
              Ver catálogo
              <ArrowRight className="h-4 w-4 transition-transform duration-200 ease-out group-hover:translate-x-0.5" />
            </Link>
            <Link
              href="/advisor"
              className="group inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-gt-border-accent bg-gt-bg/40 px-6 py-3.5 text-sm font-semibold tracking-tight text-foreground backdrop-blur-sm transition-[transform,border-color,background-color,box-shadow] duration-200 ease-out touch-manipulation hover:border-gt-yellow/50 hover:bg-gt-surface/80 hover:shadow-[0_0_24px_rgba(245,196,0,0.12)] active:scale-[0.98] sm:w-auto sm:px-7 sm:py-4"
            >
              Asesoría del Inspector
              <MessageCircle className="h-4 w-4 text-gt-yellow transition-transform duration-200 ease-out group-hover:scale-105" />
            </Link>
          </motion.div>
        </motion.div>
      </div>

      <TrustBanner embedded />
    </section>
  );
}
