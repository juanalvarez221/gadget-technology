"use client";

import Image from "next/image";
import { useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import type { ClientTestimonial } from "@/data/testimonials";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface ClientPhotoTrackProps {
  testimonials: readonly ClientTestimonial[];
  className?: string;
}

const DESKTOP_ROTATION = [-1.25, 0.85, -0.75] as const;

function TestimonialCard({
  testimonial,
  index,
}: {
  testimonial: ClientTestimonial;
  index: number;
}) {
  return (
    <article
      data-photo-frame
      data-photo-index={index}
      className="mx-auto w-full max-w-[20rem]"
    >
      <figure className="h-full">
        <div
          data-sticker-photo
          className="relative h-full overflow-hidden bg-gt-bg shadow-[0_20px_44px_rgba(8,8,9,0.38),0_1px_0_rgba(255,255,255,0.05)_inset] ring-1 ring-black"
          style={{ borderRadius: "0.9rem" }}
        >
          <div className="p-2.5 pb-0 sm:p-3 sm:pb-0">
            <div className="relative aspect-[4/5] overflow-hidden rounded-[0.55rem] bg-gt-metal-dark ring-1 ring-white/[0.07]">
              <Image
                src={testimonial.photo}
                alt={testimonial.alt}
                fill
                sizes="(max-width: 640px) 88vw, (max-width: 1024px) 45vw, 20rem"
                className="object-cover object-center"
              />
              <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-gt-bg/35" />
              <div className="pointer-events-none absolute inset-0 ring-1 ring-inset ring-black/25" />
            </div>
          </div>

          <figcaption className="border-t border-white/[0.08] px-3.5 py-3.5 sm:px-4 sm:py-4">
            <blockquote className="text-pretty">
              <p className="text-sm leading-[1.6] text-foreground/92 sm:text-sm">
                <span
                  className="mr-0.5 inline-block align-top font-display text-xl leading-[1.1] text-gt-yellow"
                  aria-hidden
                >
                  &ldquo;
                </span>
                {testimonial.quote}
                <span
                  className="ml-0.5 inline-block align-bottom font-display text-xl leading-[1.1] text-gt-yellow"
                  aria-hidden
                >
                  &rdquo;
                </span>
              </p>
            </blockquote>

            <div className="mt-3 border-t border-white/[0.07] pt-3">
              <p className="font-display text-sm font-bold tracking-tight text-foreground sm:text-[15px]">
                {testimonial.name}
              </p>
              <p className="mt-1 type-kicker text-gt-text-secondary">
                {testimonial.role}
                <span className="mx-1.5 text-gt-text-muted">·</span>
                {testimonial.city}
              </p>
            </div>
          </figcaption>

          <div
            className="pointer-events-none absolute -bottom-1.5 right-4 h-5 w-8 rounded-full bg-black/25 blur-md"
            aria-hidden
          />
        </div>
      </figure>
    </article>
  );
}

export function ClientPhotoTrack({ testimonials, className }: ClientPhotoTrackProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      if (!testimonials.length || !rootRef.current) return;

      const frames = gsap.utils.toArray<HTMLElement>("[data-photo-frame]", rootRef.current);
      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set(frames, { clearProps: "all", opacity: 1 });
        gsap.set("[data-sticker-photo]", { clearProps: "all" });
      });

      mm.add("(max-width: 1023px)", () => {
        const reveal = gsap.timeline({
          scrollTrigger: {
            trigger: rootRef.current,
            start: "top 88%",
            toggleActions: "play none none none",
            once: true,
          },
        });

        frames.forEach((el, index) => {
          const sticker = el.querySelector<HTMLElement>("[data-sticker-photo]");
          gsap.set(el, { opacity: 0, y: 20 });
          if (sticker) gsap.set(sticker, { rotation: 0, x: 0, y: 0, scale: 1 });

          reveal.to(
            el,
            { opacity: 1, y: 0, duration: 0.5, ease: "power3.out" },
            index * 0.1
          );
        });

        return () => reveal.kill();
      });

      mm.add("(min-width: 1024px) and (prefers-reduced-motion: no-preference)", () => {
        const reveal = gsap.timeline({
          scrollTrigger: {
            trigger: rootRef.current,
            start: "top 86%",
            toggleActions: "play none none none",
            once: true,
          },
        });

        frames.forEach((el, index) => {
          const restingRotation = DESKTOP_ROTATION[index % DESKTOP_ROTATION.length];
          const sticker = el.querySelector<HTMLElement>("[data-sticker-photo]");

          gsap.set(el, { opacity: 0 });
          if (sticker) {
            gsap.set(sticker, {
              y: -24,
              rotation: restingRotation + 6,
              scale: 0.96,
              transformOrigin: "50% 100%",
            });
          }

          reveal
            .to(el, { opacity: 1, duration: 0.25 }, index * 0.12)
            .to(
              sticker,
              {
                y: 0,
                rotation: restingRotation,
                scale: 1,
                duration: 0.55,
                ease: "power3.out",
              },
              "<"
            );
        });

        return () => reveal.kill();
      });

      mm.add("(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)", () => {
        const stickers = gsap.utils.toArray<HTMLElement>(
          "[data-sticker-photo]",
          rootRef.current
        );
        const cleanups = stickers.map((sticker) => {
          gsap.set(sticker, { transformPerspective: 900 });
          const rotateY = gsap.quickTo(sticker, "rotateY", {
            duration: 0.45,
            ease: "power3.out",
          });
          const rotateX = gsap.quickTo(sticker, "rotateX", {
            duration: 0.45,
            ease: "power3.out",
          });
          const scaleTo = gsap.quickTo(sticker, "scale", {
            duration: 0.4,
            ease: "power3.out",
          });
          const frame = sticker.closest<HTMLElement>("[data-photo-frame]") ?? sticker;

          const onMove = (event: PointerEvent) => {
            const rect = frame.getBoundingClientRect();
            const px = (event.clientX - rect.left) / rect.width - 0.5;
            const py = (event.clientY - rect.top) / rect.height - 0.5;
            rotateY(px * 9);
            rotateX(py * -7);
            scaleTo(1.03);
          };
          const onLeave = () => {
            rotateY(0);
            rotateX(0);
            scaleTo(1);
          };

          frame.addEventListener("pointermove", onMove);
          frame.addEventListener("pointerleave", onLeave);
          return () => {
            frame.removeEventListener("pointermove", onMove);
            frame.removeEventListener("pointerleave", onLeave);
          };
        });

        return () => {
          cleanups.forEach((fn) => fn());
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [testimonials.map((t) => t.id).join("|")] }
  );

  if (!testimonials.length) return null;

  return (
    <div
      ref={rootRef}
      className={cn("relative w-full", className)}
      aria-label="Testimonios de clientes en Gadget Technology"
    >
      <div
        className={cn(
          "mx-auto grid w-full max-w-7xl gap-6 px-4 sm:gap-8 sm:px-6",
          "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 lg:gap-10 lg:px-8"
        )}
      >
        {testimonials.map((testimonial, i) => (
          <div key={testimonial.id} className="flex justify-center px-1 py-2 sm:px-2 lg:py-3">
            <TestimonialCard testimonial={testimonial} index={i} />
          </div>
        ))}
      </div>
    </div>
  );
}
