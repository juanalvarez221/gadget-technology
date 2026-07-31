"use client";

import { motion } from "framer-motion";
import { fadeUp, VIEWPORT } from "@/lib/animations";
import { clientTestimonials } from "@/data/testimonials";
import { ClientPhotoTrack } from "@/components/home/ClientPhotoTrack";
import {
  HomeSectionBody,
  HomeSectionHeader,
  HomeViewportSection,
} from "@/components/home/HomeViewportSection";

export function SocialProof() {
  return (
    <HomeViewportSection
      className="bg-gt-cover-yellow-dark"
      innerClassName="max-w-7xl"
    >
      <HomeSectionHeader>
        <motion.div
          initial="hidden"
          whileInView="visible"
          viewport={VIEWPORT}
          variants={fadeUp}
          className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between"
        >
          <div className="max-w-xl">
            <p className="type-kicker text-gt-bg/55">
              {"// En el local"}
            </p>
            <h2
              className="mt-2 font-display font-bold text-gt-bg"
              style={{ fontSize: "clamp(1.65rem, 3.8dvh, 2.25rem)" }}
            >
              Clientes reales, compras reales
            </h2>
          </div>
          <p className="type-kicker text-gt-bg/45">
            Medellín · Colombia
          </p>
        </motion.div>
      </HomeSectionHeader>

      <HomeSectionBody className="pt-1">
        <ClientPhotoTrack testimonials={clientTestimonials} className="w-full" />
      </HomeSectionBody>
    </HomeViewportSection>
  );
}
