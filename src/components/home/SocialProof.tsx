"use client";

import { clientTestimonials } from "@/data/testimonials";
import { ClientPhotoTrack } from "@/components/home/ClientPhotoTrack";
import {
  HomeSectionBody,
  HomeSectionHeader,
  HomeViewportSection,
} from "@/components/home/HomeViewportSection";
import { Reveal } from "@/components/motion/Reveal";

export function SocialProof() {
  return (
    <HomeViewportSection
      id="social-proof"
      className="bg-gt-cover-yellow-dark"
      innerClassName="max-w-7xl"
    >
      <HomeSectionHeader>
        <Reveal className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-xl">
            <p className="type-kicker text-gt-bg/55">En el local de Medellín</p>
            <h2
              className="mt-2 font-display font-bold text-gt-bg"
              style={{ fontSize: "clamp(1.65rem, 3.8dvh, 2.25rem)" }}
            >
              Wilmar, Andrés y Santiago
            </h2>
          </div>
          <p className="type-kicker text-gt-bg/45">Compraron acá. Con asesoría.</p>
        </Reveal>
      </HomeSectionHeader>

      <HomeSectionBody className="pt-1">
        <ClientPhotoTrack testimonials={clientTestimonials} className="w-full" />
      </HomeSectionBody>
    </HomeViewportSection>
  );
}
