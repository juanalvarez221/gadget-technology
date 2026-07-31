"use client";

import { useMemo, useRef } from "react";
import gsap from "gsap";
import { useGSAP } from "@gsap/react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { Product } from "@/types/product";
import { formatSpecValue, getSpecFieldsForScope } from "@/lib/catalogFilters";

gsap.registerPlugin(useGSAP, ScrollTrigger);

interface ProductSpecsProps {
  product: Product;
}

function parseHighlight(spec: string): { label: string; value: string } {
  const parts = spec.split(/[:·|/]/).map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return { label: parts[0], value: parts.slice(1).join(" · ") };
  }
  return { label: "Detalle", value: spec };
}

export function ProductSpecs({ product }: ProductSpecsProps) {
  const rootRef = useRef<HTMLElement>(null);

  const rows = useMemo(() => {
    const fields = getSpecFieldsForScope(product.category);
    const fromFilters: { label: string; value: string; key: string }[] = [];

    for (const field of fields) {
      const raw = product.filterSpecs[field.id];
      if (raw === undefined || raw === null) continue;
      fromFilters.push({
        label: field.label,
        value: formatSpecValue(field, raw),
        key: String(field.id),
      });
    }

    const usedLabels = new Set(fromFilters.map((r) => r.label.toLowerCase()));
    const fromHighlights: { label: string; value: string; key: string }[] = [];

    product.specsHighlight.forEach((spec, i) => {
      const parsed = parseHighlight(spec);
      if (usedLabels.has(parsed.label.toLowerCase())) return;
      usedLabels.add(parsed.label.toLowerCase());
      fromHighlights.push({ ...parsed, key: `hl-${i}` });
    });

    return [...fromFilters, ...fromHighlights];
  }, [product]);

  useGSAP(
    () => {
      const root = rootRef.current;
      if (!root) return;

      const mm = gsap.matchMedia();
      mm.add(
        {
          reduceMotion: "(prefers-reduced-motion: reduce)",
          motionOk: "(prefers-reduced-motion: no-preference)",
        },
        (context) => {
          const header = root.querySelector<HTMLElement>("[data-spec-header]");
          const items = root.querySelectorAll<HTMLElement>("[data-spec-row]");

          if (context.conditions?.reduceMotion) {
            gsap.set([header, ...items], { clearProps: "all", autoAlpha: 1 });
            return;
          }

          if (header) {
            gsap.fromTo(
              header,
              { autoAlpha: 0, y: 14 },
              {
                autoAlpha: 1,
                y: 0,
                duration: 0.45,
                ease: "power3.out",
                scrollTrigger: {
                  trigger: root,
                  start: "top 82%",
                  once: true,
                },
              }
            );
          }

          gsap.fromTo(
            items,
            { autoAlpha: 0, y: 10 },
            {
              autoAlpha: 1,
              y: 0,
              duration: 0.4,
              stagger: 0.04,
              ease: "power2.out",
              scrollTrigger: {
                trigger: root,
                start: "top 78%",
                once: true,
              },
            }
          );
        }
      );

      return () => mm.revert();
    },
    { scope: rootRef, dependencies: [product.slug, rows.length] }
  );

  if (rows.length === 0) return null;

  return (
    <section
      ref={rootRef}
      aria-labelledby="product-specs-heading"
      className="mt-12 border-t border-gt-border pt-10 sm:mt-14 sm:pt-12"
    >
      <div data-spec-header className="mb-6 max-w-2xl">
        <p className="type-kicker text-gt-yellow">
          Ficha técnica
        </p>
        <h2
          id="product-specs-heading"
          className="mt-2 font-display text-xl font-bold tracking-tight text-foreground sm:text-2xl"
        >
          Especificaciones
        </h2>
        <p className="mt-2 text-sm text-gt-text-secondary">
          Detalle técnico del producto, listo para comparar con tu equipo actual.
        </p>
      </div>

      <dl className="grid gap-px overflow-hidden rounded-2xl border border-gt-border bg-gt-border sm:grid-cols-2">
        {rows.map((row) => (
          <div
            key={row.key}
            data-spec-row
            className="flex flex-col gap-1.5 bg-gt-surface/80 px-5 py-4 sm:px-6 sm:py-5"
          >
            <dt className="type-kicker text-gt-text-muted">
              {row.label}
            </dt>
            <dd className="font-mono text-sm font-medium leading-snug text-foreground sm:text-base">
              {row.value}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
