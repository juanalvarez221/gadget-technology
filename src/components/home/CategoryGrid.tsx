"use client";

import Image from "next/image";
import Link from "next/link";
import { createElement, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight, ChevronDown } from "lucide-react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useCatalogCategories } from "@/components/catalog/CatalogProvider";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { getCatalogHref } from "@/lib/catalogRoutes";
import {
  getCategoryGradient,
  getCategoryRestCover,
  getCategoryHoverCover,
  CATEGORY_COVER_QUALITY,
  getCategoryCoverSizes,
} from "@/lib/categoryCovers";
import {
  MOSAIC_FEATURED,
  PUZZLE_MOSAIC,
  PUZZLE_MOSAIC_MOBILE,
  PUZZLE_MOSAIC_TABLET,
  puzzleStyle,
} from "@/lib/categoryPuzzleLayout";
import type { Category } from "@/types/category";
import type { PuzzleCell } from "@/lib/categoryPuzzleLayout";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

const HEADER_PAD =
  "calc(4.75rem + env(safe-area-inset-top, 0px) + 0.5rem)";

function CategoryCover({
  category,
  onError,
}: {
  category: Category;
  onError: () => void;
}) {
  const restSrc = getCategoryRestCover(category);
  const hoverSrc = getCategoryHoverCover(category);
  if (!restSrc) return null;

  const hasDualCover = Boolean(hoverSrc && hoverSrc !== restSrc);
  const coverSizes = getCategoryCoverSizes(category.slug);

  return (
    <div
      className={cn(
        "absolute inset-0 overflow-hidden transition-colors duration-500 ease-out",
        hasDualCover ? "bg-black group-hover:bg-gt-cover-yellow" : "bg-gt-bg"
      )}
    >
      <Image
        src={restSrc}
        alt={category.name}
        fill
        unoptimized
        sizes={coverSizes}
        quality={CATEGORY_COVER_QUALITY}
        className={cn(
          "object-contain object-center transition-opacity duration-500 ease-out",
          hasDualCover ? "opacity-100 group-hover:opacity-0" : "opacity-95"
        )}
        onError={onError}
        priority={MOSAIC_FEATURED.has(category.slug)}
      />
      {hasDualCover && hoverSrc ? (
        <Image
          src={hoverSrc}
          alt=""
          fill
          unoptimized
          sizes={coverSizes}
          quality={CATEGORY_COVER_QUALITY}
          className="object-contain object-center opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100"
          aria-hidden
        />
      ) : null}
    </div>
  );
}

function CategoryTile({
  category,
  index,
  style,
  featured = false,
}: {
  category: Category;
  index: number;
  style: React.CSSProperties;
  featured?: boolean;
}) {
  const Icon = getCategoryIcon(category.icon);
  const href = getCatalogHref(category.slug);
  const reduceMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);
  const restSrc = getCategoryRestCover(category);
  const hoverSrc = getCategoryHoverCover(category);
  const hasCover = Boolean(restSrc) && !imgFailed;
  const hasDualCover = Boolean(hoverSrc && hoverSrc !== restSrc) && hasCover;
  const tileRef = useRef<HTMLAnchorElement>(null);

  useGSAP(
    () => {
      const el = tileRef.current;
      if (!el) return;
      const mm = gsap.matchMedia();
      mm.add(
        "(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)",
        () => {
          gsap.set(el, { transformPerspective: 760, transformStyle: "preserve-3d" });
          const rotateX = gsap.quickTo(el, "rotateX", {
            duration: 0.4,
            ease: "power3.out",
          });
          const rotateY = gsap.quickTo(el, "rotateY", {
            duration: 0.4,
            ease: "power3.out",
          });
          const scaleTo = gsap.quickTo(el, "scale", {
            duration: 0.35,
            ease: "power3.out",
          });
          const onMove = (event: PointerEvent) => {
            const rect = el.getBoundingClientRect();
            const px = (event.clientX - rect.left) / rect.width - 0.5;
            const py = (event.clientY - rect.top) / rect.height - 0.5;
            rotateY(px * 6);
            rotateX(py * -6);
            scaleTo(1.02);
          };
          const onLeave = () => {
            rotateX(0);
            rotateY(0);
            scaleTo(1);
          };
          el.addEventListener("pointermove", onMove);
          el.addEventListener("pointerleave", onLeave);
          return () => {
            el.removeEventListener("pointermove", onMove);
            el.removeEventListener("pointerleave", onLeave);
          };
        }
      );
      return () => mm.revert();
    },
    { scope: tileRef }
  );

  return (
    <motion.div
      style={style}
      className="min-h-0 min-w-0 overflow-hidden"
      initial={reduceMotion ? false : { opacity: 0, y: 10 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      transition={{
        duration: 0.32,
        delay: Math.min(index * 0.035, 0.28),
        ease: [0.22, 1, 0.36, 1],
      }}
    >
      <Link
          ref={tileRef}
          href={href}
          className={cn(
          "group relative flex h-full min-h-11 w-full cursor-pointer overflow-hidden rounded-xl border outline-none",
          "transition-[border-color,box-shadow,background-color,transform] duration-300 ease-out",
          "touch-manipulation [-webkit-tap-highlight-color:transparent] active:scale-[0.985]",
          "focus-visible:ring-2 focus-visible:ring-gt-bg focus-visible:ring-offset-2 focus-visible:ring-offset-gt-cover-yellow",
          "sm:rounded-2xl",
          hasDualCover
            ? "border-gt-bg/20 bg-black shadow-[0_6px_20px_rgba(8,8,9,0.2)] hover:border-gt-bg/10 hover:bg-gt-cover-yellow"
            : "border-gt-bg/15 bg-gt-surface shadow-[0_6px_20px_rgba(8,8,9,0.26)] hover:border-gt-border-accent"
        )}
      >
        {!hasCover ? (
          <div
            className="absolute inset-0"
            style={{ background: getCategoryGradient(category.slug) }}
            aria-hidden
          />
        ) : (
          <CategoryCover category={category} onError={() => setImgFailed(true)} />
        )}

        {hasDualCover ? (
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[44%] bg-gradient-to-t from-gt-bg/90 via-gt-bg/35 to-transparent transition-opacity duration-300 group-hover:opacity-0" />
        ) : (
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-gt-bg/90 via-gt-bg/25 to-gt-bg/5" />
        )}

        <div
          className={cn(
            "relative z-10 flex h-full w-full flex-col justify-between",
            featured ? "p-3 sm:p-4" : "p-2.5 sm:p-3"
          )}
        >
          <span
            className={cn(
              "flex items-center justify-center self-start rounded-lg border backdrop-blur-sm",
              featured ? "h-8 w-8 sm:h-9 sm:w-9" : "h-7 w-7 sm:h-8 sm:w-8",
              hasDualCover
                ? "border-gt-border-accent/50 bg-gt-bg/60 text-gt-yellow group-hover:border-gt-bg/20 group-hover:bg-gt-bg/10 group-hover:text-gt-bg"
                : "border-gt-border-accent/50 bg-gt-bg/60 text-gt-yellow"
            )}
          >
            {createElement(Icon, {
              className: featured ? "h-3.5 w-3.5 sm:h-4 sm:w-4" : "h-3 w-3 sm:h-3.5 sm:w-3.5",
            })}
          </span>

          <div className="flex items-end justify-between gap-1">
            <h3
              className={cn(
                "font-display font-bold leading-tight",
                featured ? "text-sm sm:text-base md:text-lg" : "text-[0.8125rem] sm:text-sm md:text-base",
                hasDualCover
                  ? "text-foreground group-hover:text-gt-bg"
                  : "text-foreground"
              )}
            >
              {category.name}
            </h3>
            <ArrowUpRight
              className={cn(
                "shrink-0 opacity-80 transition-transform duration-200 group-hover:-translate-y-0.5 group-hover:translate-x-0.5",
                featured ? "h-4 w-4" : "h-3.5 w-3.5",
                hasDualCover
                  ? "text-gt-text-muted group-hover:text-gt-bg"
                  : "text-gt-text-muted group-hover:text-gt-yellow"
              )}
            />
          </div>
        </div>
      </Link>
    </motion.div>
  );
}

function PuzzleBoard({
  categories,
  layout,
  cols,
  rows,
  className,
}: {
  categories: Category[];
  layout: Record<string, PuzzleCell>;
  cols: number;
  rows: number;
  className?: string;
}) {
  const featured = MOSAIC_FEATURED;

  return (
    <div className={cn("h-full min-h-0 w-full", className)}>
      <div
        className="grid h-full w-full gap-1.5 sm:gap-2.5 md:gap-3"
        style={{
          gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
          gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
        }}
      >
        {categories
          .filter((cat) => layout[cat.slug])
          .map((cat, i) => (
            <CategoryTile
              key={cat.id}
              category={cat}
              index={i}
              featured={featured.has(cat.slug)}
              style={puzzleStyle(layout[cat.slug])}
            />
          ))}
      </div>
    </div>
  );
}

/**
 * Sección a viewport exacto: el mosaico llena el alto visible bajo el header.
 * Sin scroll horizontal. Mobile-first.
 */
export function CategoryGrid() {
  const categories = useCatalogCategories();
  const reduceMotion = useReducedMotion();

  return (
    <section
      id="categorias"
      aria-labelledby="categorias-heading"
      className={cn(
        "relative z-10 flex w-full snap-start flex-col bg-gt-cover-yellow",
        "h-[100svh] max-h-[100svh]",
        "supports-[height:100dvh]:h-dvh supports-[height:100dvh]:max-h-dvh"
      )}
    >
      <div
        className="mx-auto flex h-full w-full max-w-none flex-col px-2.5 pb-[max(0.5rem,env(safe-area-inset-bottom))] sm:px-4 lg:px-6"
        style={{ paddingTop: HEADER_PAD }}
      >
        <header className="mb-2 flex shrink-0 items-end justify-between gap-3 sm:mb-3">
          <div>
            <p className="type-kicker text-[0.65rem] text-gt-bg/55 sm:text-xs">
              Portátiles, audio, energía, redes
            </p>
            <h2
              id="categorias-heading"
              className="mt-0.5 font-display font-bold leading-none text-gt-bg"
              style={{ fontSize: "clamp(1.25rem, 3.2dvh, 1.85rem)" }}
            >
              Entrá por tipo
            </h2>
          </div>
            <a
              href="#social-proof"
              className="inline-flex min-h-10 items-center gap-1 rounded-full px-2.5 text-[11px] font-medium text-gt-bg/55 transition-colors hover:text-gt-bg sm:min-h-11 sm:px-3"
            >
              Clientes
              <ChevronDown
                className={cn(
                  "h-3.5 w-3.5",
                  !reduceMotion && "motion-safe:animate-[home-scroll-hint_1.6s_ease-in-out_infinite]"
                )}
              />
            </a>
        </header>

        <div className="min-h-0 flex-1">
          <PuzzleBoard
            categories={categories}
            layout={PUZZLE_MOSAIC_MOBILE}
            cols={6}
            rows={6}
            className="md:hidden"
          />
          <PuzzleBoard
            categories={categories}
            layout={PUZZLE_MOSAIC_TABLET}
            cols={8}
            rows={5}
            className="hidden md:block lg:hidden"
          />
          <PuzzleBoard
            categories={categories}
            layout={PUZZLE_MOSAIC}
            cols={12}
            rows={4}
            className="hidden lg:block"
          />
        </div>
      </div>
    </section>
  );
}
