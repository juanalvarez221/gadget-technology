"use client";

import { useRef } from "react";
import Image from "next/image";
import Link from "next/link";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowLeft, type LucideIcon } from "lucide-react";
import { useCatalogCategories } from "@/components/catalog/CatalogProvider";
import { getCategoryExperience } from "@/lib/categoryExperiences";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { getCategoryHoverCover, getCategoryRestCover } from "@/lib/categoryCovers";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface CatalogHeaderProps {
  category?: string;
}

export function CatalogHeader({ category = "all" }: CatalogHeaderProps) {
  const categories = useCatalogCategories();
  const experience = getCategoryExperience(category);
  const cat = category !== "all" ? categories.find((c) => c.slug === category) : null;
  const Icon = cat ? getCategoryIcon(cat.icon) : null;

  if (category === "all") {
    return <OverviewHero experience={experience} />;
  }

  return (
    <CategoryCoverHero
      category={category}
      name={cat?.name ?? experience.headline}
      coverImage={getCategoryRestCover(cat ?? {})}
      coverImageHover={getCategoryHoverCover(cat ?? {})}
      experience={experience}
      Icon={Icon}
    />
  );
}

function OverviewHero({
  experience,
}: {
  experience: ReturnType<typeof getCategoryExperience>;
}) {
  const rootRef = useRef<HTMLElement>(null);

  useGSAP(
    () => {
      const mm = gsap.matchMedia();
      mm.add("(prefers-reduced-motion: reduce)", () => {
        gsap.set("[data-catalog-hero]", { clearProps: "all", opacity: 1, y: 0 });
      });
      mm.add("(prefers-reduced-motion: no-preference)", () => {
        const els = gsap.utils.toArray<HTMLElement>("[data-catalog-hero]");
        gsap.from(els, {
          opacity: 0,
          y: 18,
          duration: 0.55,
          stagger: 0.08,
          ease: "power3.out",
        });
      });
      return () => mm.revert();
    },
    { scope: rootRef }
  );

  return (
    <header
      ref={rootRef}
      className="relative mb-8 overflow-hidden rounded-2xl border border-gt-border"
    >
      <div
        className={cn(
          "pointer-events-none absolute inset-0 bg-gradient-to-br",
          experience.heroTone
        )}
        aria-hidden
      />
      <div className="pointer-events-none absolute inset-0 blueprint-grid opacity-25" aria-hidden />

      <div className="relative px-4 py-7 sm:px-8 sm:py-10 lg:px-10 lg:py-11">
        <span data-catalog-hero className="type-kicker mb-3 inline-block text-gt-yellow">
          {experience.kicker}
        </span>
        <h1 data-catalog-hero className="type-h1 max-w-3xl text-foreground">
          {experience.headline}
        </h1>
        <p data-catalog-hero className="type-body-sm mt-3 max-w-prose text-gt-text-secondary">
          {experience.lead}
        </p>
        <p data-catalog-hero className="type-caption mt-5 font-mono text-gt-yellow/90">
          {experience.insight}
        </p>
      </div>
    </header>
  );
}

function CategoryCoverHero({
  category,
  name,
  coverImage,
  coverImageHover,
  experience,
  Icon,
}: {
  category: string;
  name: string;
  coverImage?: string;
  coverImageHover?: string;
  experience: ReturnType<typeof getCategoryExperience>;
  Icon: LucideIcon | null;
}) {
  const rootRef = useRef<HTMLElement>(null);
  const orangeRef = useRef<HTMLDivElement>(null);
  const blackRef = useRef<HTMLDivElement>(null);

  useGSAP(
    () => {
      const orange = orangeRef.current;
      const black = blackRef.current;
      if (!orange || !coverImageHover) return;

      const mm = gsap.matchMedia();

      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          motionOk: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const { reduceMotion } = context.conditions!;

          gsap.set(orange, { autoAlpha: 0, scale: 1.05 });
          if (black) gsap.set(black, { scale: 1.03 });

          if (reduceMotion || !black) return;

          const tl = gsap.timeline({
            repeat: -1,
            paused: true,
            defaults: { ease: "power2.inOut" },
          });

          tl.to(black, { scale: 1.07, duration: 4.8 }, 0)
            .to(orange, { autoAlpha: 1, duration: 1.4 }, 2.4)
            .fromTo(orange, { scale: 1.06 }, { scale: 1.02, duration: 4.6 }, 2.4)
            .to(orange, { autoAlpha: 0, duration: 1.4 }, 6.4)
            .to(black, { scale: 1.03, duration: 1.4 }, 6.4)
            .to({}, { duration: 0.75 });

          const st = ScrollTrigger.create({
            trigger: rootRef.current,
            start: "top bottom",
            end: "bottom top",
            onEnter: () => tl.play(),
            onEnterBack: () => tl.play(),
            onLeave: () => tl.pause(),
            onLeaveBack: () => tl.pause(),
          });

          return () => {
            st.kill();
            tl.kill();
          };
        }
      );

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [category, coverImage, coverImageHover], revertOnUpdate: true }
  );

  return (
    <header
      ref={rootRef}
      className="relative isolate mb-6 w-full overflow-hidden md:mb-8 min-h-[min(52dvh,26rem)] md:min-h-[calc(100dvh-4.75rem-env(safe-area-inset-top,0px))]"
    >
      <div className="absolute inset-0 bg-gt-bg" aria-hidden>
        {coverImage && (
          <div ref={blackRef} className="absolute inset-0 will-change-transform">
            <Image
              src={coverImage}
              alt=""
              fill
              priority
              className="object-cover object-[center_30%] sm:object-center"
              sizes="100vw"
              aria-hidden
            />
          </div>
        )}
        {coverImageHover && (
          <div ref={orangeRef} className="absolute inset-0 will-change-transform" style={{ opacity: 0 }}>
            <Image
              src={coverImageHover}
              alt=""
              fill
              className="object-cover object-[center_30%] sm:object-center"
              sizes="100vw"
              aria-hidden
            />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-gt-bg via-gt-bg/55 to-gt-bg/35 md:bg-gradient-to-r md:from-gt-bg md:via-gt-bg/55 md:to-transparent" />
        <div className="absolute inset-0 bg-gradient-to-t from-gt-bg via-transparent to-gt-bg/40 md:via-gt-bg/10" />
        <div className="absolute inset-0 blueprint-grid opacity-[0.1]" />
      </div>

      <div className="relative z-10 mx-auto flex min-h-[min(52dvh,26rem)] w-full max-w-7xl flex-col justify-end px-4 pb-8 pt-16 sm:px-6 sm:pb-10 sm:pt-20 md:min-h-[calc(100dvh-4.75rem-env(safe-area-inset-top,0px))] md:justify-end md:pb-12 md:pt-28 lg:px-8 lg:pb-14">
        <div className="max-w-xl">
          <Link
            href="/catalog"
            className="mb-4 inline-flex min-h-11 items-center gap-2 type-kicker text-gt-text-secondary transition-colors hover:text-gt-yellow focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gt-yellow focus-visible:ring-offset-2 focus-visible:ring-offset-gt-bg sm:mb-5"
          >
            <ArrowLeft className="h-3.5 w-3.5 shrink-0" />
            Toda la vitrina
          </Link>

          <div className="mb-3 flex items-center gap-3 sm:mb-4">
            {Icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-gt-border-accent bg-gt-bg/50 text-gt-yellow backdrop-blur-sm">
                <Icon className="h-5 w-5" strokeWidth={1.75} />
              </span>
            )}
            <span className="type-kicker text-gt-yellow">
              {experience.kicker}
            </span>
          </div>

          <h1 className="type-h1 text-foreground">
            {experience.headline}
          </h1>
          <p className="type-body-sm mt-3 max-w-prose text-gt-text-secondary sm:mt-4">
            {experience.lead}
          </p>

          <p className="type-caption mt-4 max-w-prose font-mono leading-relaxed text-gt-yellow/90 sm:mt-5">
            {experience.insight}
          </p>

          <ul className="mt-4 hidden flex-wrap gap-1.5 sm:mt-5 sm:flex sm:gap-2">
            {experience.criteria.map((item) => (
              <li
                key={item}
                className="type-kicker rounded-md border border-gt-border/80 bg-gt-bg/55 px-2.5 py-1 tracking-wider text-gt-text-secondary backdrop-blur-sm"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>

        <p className="sr-only">
          Categoría {name}. Portada negra en reposo y naranja al destacar.
        </p>
      </div>
    </header>
  );
}
