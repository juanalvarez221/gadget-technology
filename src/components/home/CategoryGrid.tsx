"use client";

import Image from "next/image";
import Link from "next/link";
import { createElement, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowUpRight } from "lucide-react";
import { useCatalogCategories } from "@/components/catalog/CatalogProvider";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { getCatalogHref } from "@/lib/catalogRoutes";
import {
  getCategoryGradient,
  CATEGORY_COVER_QUALITY,
  getCategoryCoverSizes,
} from "@/lib/categoryCovers";
import { PUZZLE_MOSAIC, PUZZLE_MOSAIC_MOBILE, puzzleStyle } from "@/lib/categoryPuzzleLayout";
import type { Category } from "@/types/category";
import type { PuzzleCell } from "@/lib/categoryPuzzleLayout";
import { HomeViewportSection } from "@/components/home/HomeViewportSection";
import { cn } from "@/lib/cn";

function CategoryCover({
  category,
  onError,
}: {
  category: Category;
  onError: () => void;
}) {
  const hasDualCover = Boolean(category.coverImage && category.coverImageHover);

  if (!category.coverImage) return null;

  const coverSizes = getCategoryCoverSizes(category.slug);
  const coverQuality = CATEGORY_COVER_QUALITY;

  return (
    <div
      className={cn(
        "absolute inset-0 overflow-hidden transition-colors duration-700 ease-[cubic-bezier(0.23,1,0.32,1)]",
        hasDualCover ? "bg-black group-hover:bg-gt-cover-yellow" : "bg-gt-bg"
      )}
    >
      <Image
        src={category.coverImage}
        alt={category.name}
        fill
        unoptimized
        sizes={coverSizes}
        quality={coverQuality}
        className={cn(
          "object-contain object-center transition-opacity duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] [image-rendering:auto]",
          hasDualCover ? "opacity-100 group-hover:opacity-0" : "opacity-95"
        )}
        onError={onError}
        priority={category.slug === "portatiles"}
      />
      {hasDualCover && category.coverImageHover && (
        <Image
          src={category.coverImageHover}
          alt=""
          fill
          unoptimized
          sizes={coverSizes}
          quality={coverQuality}
          className="object-contain object-center opacity-0 transition-opacity duration-700 ease-[cubic-bezier(0.23,1,0.32,1)] group-hover:opacity-100"
          aria-hidden
        />
      )}
    </div>
  );
}

function CategoryTile({
  category,
  index,
  style,
}: {
  category: Category;
  index: number;
  style: React.CSSProperties;
}) {
  const Icon = getCategoryIcon(category.icon);
  const href = getCatalogHref(category.slug);
  const reduceMotion = useReducedMotion();
  const [imgFailed, setImgFailed] = useState(false);
  const coverSrc = category.coverImage;
  const hasCover = Boolean(coverSrc) && !imgFailed;
  const hasDualCover = Boolean(category.coverImageHover) && hasCover;

  return (
    <motion.div
      style={style}
      className="min-h-0 min-w-0 overflow-hidden"
      initial={reduceMotion ? false : { opacity: 0, scale: 0.96 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ duration: 0.35, delay: index * 0.04, ease: [0.23, 1, 0.32, 1] }}
    >
      <Link
        href={href}
        className={cn(
          "group relative block h-full w-full cursor-pointer overflow-hidden rounded-lg border outline-none transition-[border-color,box-shadow,background-color] duration-500 ease-out active:scale-[0.98] focus-visible:ring-2 focus-visible:ring-gt-bg focus-visible:ring-offset-2 focus-visible:ring-offset-gt-cover-yellow sm:rounded-xl",
          hasDualCover
            ? "border-gt-bg/20 bg-black shadow-[0_6px_24px_rgba(8,8,9,0.22)] hover:border-gt-bg/10 hover:bg-gt-cover-yellow hover:shadow-[0_10px_32px_rgba(8,8,9,0.18)]"
            : "border-gt-bg/15 bg-gt-surface shadow-[0_6px_24px_rgba(8,8,9,0.28)] hover:border-gt-border-accent hover:shadow-[0_10px_36px_rgba(8,8,9,0.35)]"
        )}
      >
        {!hasCover && (
          <div
            className="absolute inset-0 transition-transform duration-500 ease-out group-hover:scale-[1.03]"
            style={{ background: getCategoryGradient(category.slug) }}
            aria-hidden
          />
        )}

        {hasCover && <CategoryCover category={category} onError={() => setImgFailed(true)} />}

        {hasDualCover ? (
          <div className="absolute inset-x-0 bottom-0 h-[40%] bg-gradient-to-t from-gt-bg/82 via-gt-bg/28 to-transparent transition-opacity duration-500 group-hover:opacity-0" />
        ) : (
          <div className="absolute inset-0 bg-gradient-to-t from-gt-bg/90 via-gt-bg/25 to-gt-bg/5" />
        )}

        <div className="relative z-10 flex h-full flex-col justify-between p-2 sm:p-2.5 md:p-3">
          <span
            className={cn(
              "flex h-6 w-6 items-center justify-center self-start rounded-md border backdrop-blur-sm transition-[border-color,background-color,color] duration-500 sm:h-7 sm:w-7 md:h-8 md:w-8 md:rounded-lg",
              hasDualCover
                ? "border-gt-border-accent/50 bg-gt-bg/60 text-gt-yellow group-hover:border-gt-bg/20 group-hover:bg-gt-bg/10 group-hover:text-gt-bg"
                : "border-gt-border-accent/50 bg-gt-bg/60 text-gt-yellow"
            )}
          >
            {createElement(Icon, {
              className: "h-3 w-3 sm:h-3.5 sm:w-3.5 md:h-4 md:w-4",
            })}
          </span>

          <div className="flex items-end justify-between gap-1">
            <h3
              className={cn(
                "font-display text-xs font-bold leading-tight transition-colors duration-500 sm:text-xs md:text-sm lg:text-base",
                hasDualCover
                  ? "text-foreground group-hover:text-gt-bg"
                  : "text-foreground"
              )}
            >
              {category.name}
            </h3>
            <ArrowUpRight
              className={cn(
                "h-3 w-3 shrink-0 transition-all duration-200 sm:h-3.5 sm:w-3.5",
                hasDualCover
                  ? "text-gt-text-muted group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gt-bg"
                  : "text-gt-text-muted group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-gt-yellow"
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
  scrollable = false,
}: {
  categories: Category[];
  layout: Record<string, PuzzleCell>;
  cols: number;
  rows: number;
  className?: string;
  scrollable?: boolean;
}) {
  return (
    <div
      className={cn(
        "h-[min(52dvh,22rem)] w-full sm:h-[min(58dvh,26rem)] lg:h-[min(62dvh,30rem)]",
        scrollable
          ? "overflow-x-auto overscroll-x-contain touch-pan-x scroll-smooth [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          : "overflow-hidden",
        className
      )}
    >
      <div
        className={cn(
          "grid h-full w-full gap-2 sm:gap-2.5",
          scrollable && "min-w-[42rem]"
        )}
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
              style={puzzleStyle(layout[cat.slug])}
            />
          ))}
      </div>
    </div>
  );
}

export function CategoryGrid() {
  const categories = useCatalogCategories();

  return (
    <HomeViewportSection className="bg-gt-cover-yellow" innerClassName="w-full max-w-none">
      <div className="relative flex flex-col px-3 py-8 sm:px-5 sm:py-10 lg:px-6 lg:py-12">
        <div className="mb-3 shrink-0 sm:mb-4">
          <p className="type-kicker text-gt-bg/55 sm:text-xs">
            {"// Explorar por área"}
          </p>
          <h2
            className="mt-1 font-display font-bold text-gt-bg"
            style={{ fontSize: "clamp(1.25rem, 3.2dvh, 1.875rem)" }}
          >
            Categorías
          </h2>
        </div>

        <PuzzleBoard
          categories={categories}
          layout={PUZZLE_MOSAIC_MOBILE}
          cols={12}
          rows={4}
          scrollable
          className="md:hidden"
        />
        <PuzzleBoard
          categories={categories}
          layout={PUZZLE_MOSAIC}
          cols={12}
          rows={4}
          className="hidden md:block"
        />
      </div>
    </HomeViewportSection>
  );
}
