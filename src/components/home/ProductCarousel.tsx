"use client";

import { useCallback, useEffect, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { useReducedMotion } from "framer-motion";
import type { Product } from "@/types/product";
import { ProductCard } from "@/components/catalog/ProductCard";
import { cn } from "@/lib/cn";

gsap.registerPlugin(useGSAP);

const PX_PER_SECOND = 48;
const RESUME_AFTER_INTERACTION_S = 3.5;
const DRAG_START_THRESHOLD = 6;
const AXIS_LOCK_THRESHOLD = 10;
const DRAG_CLICK_THRESHOLD = 6;
const VERTICAL_CANCEL_RATIO = 1.35;
const INERTIA_FACTOR = 0.22;
const INERTIA_MAX = 520;

interface DragState {
  pointerId: number;
  startX: number;
  startY: number;
  startTranslateX: number;
  lastX: number;
  lastTime: number;
  velocityX: number;
  locked: boolean;
}

interface ProductCarouselProps {
  products: Product[];
  className?: string;
  ariaLabel?: string;
}

function normalizeLoopX(x: number, loopWidth: number) {
  if (loopWidth <= 0) return 0;
  let next = x % loopWidth;
  if (next > 0) next -= loopWidth;
  return next;
}

export function ProductCarousel({
  products,
  className,
  ariaLabel = "Productos más vendidos",
}: ProductCarouselProps) {
  const reduceMotion = useReducedMotion();
  const rootRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const tweenRef = useRef<gsap.core.Tween | null>(null);
  const inertiaTweenRef = useRef<gsap.core.Tween | null>(null);
  const resumeTimerRef = useRef<gsap.core.Tween | null>(null);
  const isInViewRef = useRef(true);
  const isPausedByUserRef = useRef(false);
  const loopWidthRef = useRef(0);
  const dragRef = useRef<DragState | null>(null);
  const didDragRef = useRef(false);
  const isDraggingRef = useRef(false);

  const loopProducts = [...products, ...products];
  const productKey = products.map((p) => p.slug).join("|");

  const playCarousel = useCallback(() => {
    if (isInViewRef.current && !isPausedByUserRef.current && !isDraggingRef.current) {
      tweenRef.current?.play();
    }
  }, []);

  const pauseForProductInteraction = useCallback(() => {
    isPausedByUserRef.current = true;
    resumeTimerRef.current?.kill();
    inertiaTweenRef.current?.kill();
    tweenRef.current?.pause();
  }, []);

  const scheduleResume = useCallback(() => {
    resumeTimerRef.current?.kill();
    resumeTimerRef.current = gsap.delayedCall(RESUME_AFTER_INTERACTION_S, () => {
      isPausedByUserRef.current = false;
      playCarousel();
    });
  }, [playCarousel]);

  const startInfiniteTween = useCallback(
    (fromX?: number) => {
      const track = trackRef.current;
      if (!track || products.length < 2) return;

      const loopWidth = track.scrollWidth / 2;
      loopWidthRef.current = loopWidth;
      if (loopWidth <= 0) return;

      inertiaTweenRef.current?.kill();

      const currentX =
        typeof fromX === "number"
          ? normalizeLoopX(fromX, loopWidth)
          : normalizeLoopX(gsap.getProperty(track, "x") as number, loopWidth);

      gsap.set(track, { x: currentX });
      tweenRef.current?.kill();

      const duration = Math.max(22, loopWidth / PX_PER_SECOND);
      const distanceLeft = loopWidth + currentX;
      const leadDuration = (distanceLeft / loopWidth) * duration;

      tweenRef.current = gsap.to(track, {
        x: -loopWidth,
        duration: leadDuration,
        ease: "none",
        onComplete: () => {
          gsap.set(track, { x: 0 });
          tweenRef.current = gsap.to(track, {
            x: -loopWidth,
            duration,
            ease: "none",
            repeat: -1,
          });
          playCarousel();
        },
      });

      playCarousel();
    },
    [playCarousel, products.length]
  );

  useGSAP(
    () => {
      const track = trackRef.current;
      const root = rootRef.current;
      if (!track || !root || products.length < 2) return;

      const mm = gsap.matchMedia();

      mm.add("(prefers-reduced-motion: reduce)", () => {
        tweenRef.current?.kill();
        inertiaTweenRef.current?.kill();
        gsap.set(track, { x: 0, clearProps: "transform" });
      });

      mm.add("(prefers-reduced-motion: no-preference)", () => {
        requestAnimationFrame(() => requestAnimationFrame(() => startInfiniteTween(0)));

        const observer = new IntersectionObserver(
          ([entry]) => {
            isInViewRef.current = entry.isIntersecting;
            if (entry.isIntersecting) playCarousel();
            else tweenRef.current?.pause();
          },
          { threshold: 0.12 }
        );
        observer.observe(root);

        const onResize = () => startInfiniteTween();
        window.addEventListener("resize", onResize);

        return () => {
          observer.disconnect();
          window.removeEventListener("resize", onResize);
          resumeTimerRef.current?.kill();
          inertiaTweenRef.current?.kill();
          tweenRef.current?.kill();
        };
      });

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [productKey, reduceMotion, playCarousel, startInfiniteTween] }
  );

  useEffect(() => {
    if (reduceMotion) return;

    const root = rootRef.current;
    const track = trackRef.current;
    if (!root || !track) return;

    const setDraggingUi = (active: boolean) => {
      isDraggingRef.current = active;
      root.classList.toggle("carousel-is-dragging", active);
      document.body.style.cursor = active ? "grabbing" : "";
    };

    const clearDrag = () => {
      dragRef.current = null;
      setDraggingUi(false);
    };

    const lockHorizontalDrag = (event: PointerEvent, drag: DragState) => {
      drag.locked = true;
      isPausedByUserRef.current = true;
      inertiaTweenRef.current?.kill();
      tweenRef.current?.pause();
      root.setPointerCapture(event.pointerId);
      setDraggingUi(true);
    };

    const finishDrag = (drag: DragState) => {
      const currentX = gsap.getProperty(track, "x") as number;
      const throwDistance = Math.max(
        -INERTIA_MAX,
        Math.min(INERTIA_MAX, drag.velocityX * INERTIA_FACTOR)
      );
      const targetX = currentX + throwDistance;

      if (Math.abs(throwDistance) > 2) {
        inertiaTweenRef.current = gsap.to(track, {
          x: targetX,
          duration: 0.42,
          ease: "power3.out",
          onComplete: () => {
            startInfiniteTween(gsap.getProperty(track, "x") as number);
            isPausedByUserRef.current = false;
          },
        });
      } else {
        startInfiniteTween(currentX);
        isPausedByUserRef.current = false;
      }

      clearDrag();
    };

    const onPointerDown = (event: PointerEvent) => {
      if (event.button !== 0) return;

      resumeTimerRef.current?.kill();
      inertiaTweenRef.current?.kill();
      didDragRef.current = false;

      const now = performance.now();
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTranslateX: gsap.getProperty(track, "x") as number,
        lastX: event.clientX,
        lastTime: now,
        velocityX: 0,
        locked: false,
      };
    };

    const onPointerMove = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;

      const deltaX = event.clientX - drag.startX;
      const deltaY = event.clientY - drag.startY;
      const now = performance.now();
      const frameDelta = event.clientX - drag.lastX;
      const frameDuration = Math.max(now - drag.lastTime, 1);

      drag.velocityX = (frameDelta / frameDuration) * 16;
      drag.lastX = event.clientX;
      drag.lastTime = now;

      if (!drag.locked) {
        const absX = Math.abs(deltaX);
        const absY = Math.abs(deltaY);

        if (absX < DRAG_START_THRESHOLD && absY < DRAG_START_THRESHOLD) return;

        if (absY > absX * VERTICAL_CANCEL_RATIO && absY > AXIS_LOCK_THRESHOLD) {
          dragRef.current = null;
          return;
        }

        if (absX >= AXIS_LOCK_THRESHOLD && absX >= absY * 0.75) {
          lockHorizontalDrag(event, drag);
        } else {
          return;
        }
      }

      event.preventDefault();

      if (Math.abs(deltaX) > DRAG_CLICK_THRESHOLD) {
        didDragRef.current = true;
      }

      gsap.set(track, { x: drag.startTranslateX + deltaX });
    };

    const onPointerUp = (event: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag || event.pointerId !== drag.pointerId) return;

      if (drag.locked) {
        if (root.hasPointerCapture(event.pointerId)) {
          root.releasePointerCapture(event.pointerId);
        }
        finishDrag(drag);
        return;
      }

      clearDrag();
    };

    const onClickCapture = (event: MouseEvent) => {
      if (!didDragRef.current) return;
      event.preventDefault();
      event.stopPropagation();
      didDragRef.current = false;
    };

    const onDragStart = (event: DragEvent) => {
      event.preventDefault();
    };

    root.addEventListener("pointerdown", onPointerDown, { capture: true });
    root.addEventListener("click", onClickCapture, { capture: true });
    root.addEventListener("dragstart", onDragStart, { capture: true });
    window.addEventListener("pointermove", onPointerMove, { passive: false });
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);

    return () => {
      root.removeEventListener("pointerdown", onPointerDown, { capture: true });
      root.removeEventListener("click", onClickCapture, { capture: true });
      root.removeEventListener("dragstart", onDragStart, { capture: true });
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);
      clearDrag();
      root.classList.remove("carousel-is-dragging");
    };
  }, [reduceMotion, startInfiniteTween]);

  const handleProductClick = useCallback(
    (event: React.MouseEvent) => {
      if (didDragRef.current) {
        event.preventDefault();
        event.stopPropagation();
        return;
      }
      pauseForProductInteraction();
      scheduleResume();
    },
    [pauseForProductInteraction, scheduleResume]
  );

  if (!products.length) return null;

  return (
    <div
      ref={rootRef}
      className={cn("carousel-root relative", className)}
      role="region"
      aria-roledescription="carrusel"
      aria-label={ariaLabel}
    >
      <div
        className="pointer-events-none absolute inset-y-0 left-0 z-10 w-12 bg-gradient-to-r from-gt-bg via-gt-bg/90 to-transparent sm:w-20 lg:w-24"
        aria-hidden
      />
      <div
        className="pointer-events-none absolute inset-y-0 right-0 z-10 w-12 bg-gradient-to-l from-gt-bg via-gt-bg/90 to-transparent sm:w-20 lg:w-24"
        aria-hidden
      />

      <div
        ref={viewportRef}
        className={cn(
          "carousel-drag-viewport overflow-hidden py-1 touch-pan-y",
          !reduceMotion && "cursor-grab select-none"
        )}
      >
        {reduceMotion ? (
          <div className="flex gap-4 px-1">
            {products.map((product, i) => (
              <div
                key={product.slug}
                className="w-[min(82vw,18.5rem)] shrink-0 sm:w-[17.5rem] lg:w-[19rem]"
              >
                <ProductCard product={product} index={i} className="h-full" imageSizes="(max-width: 640px) 82vw, 304px" />
              </div>
            ))}
          </div>
        ) : (
          <div
            ref={trackRef}
            className="flex w-max gap-4 px-1 will-change-transform"
            onDragStart={(event) => event.preventDefault()}
          >
            {loopProducts.map((product, i) => (
              <div
                key={`${product.slug}-${i}`}
                className="carousel-card w-[min(82vw,18.5rem)] shrink-0 sm:w-[17.5rem] lg:w-[19rem]"
                onClickCapture={handleProductClick}
              >
                <ProductCard
                  product={product}
                  index={i % products.length}
                  className="h-full"
                  imageSizes="(max-width: 640px) 82vw, 304px"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
