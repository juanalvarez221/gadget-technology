"use client";

import { useEffect, type RefObject } from "react";
import { trackAnalyticsEvents } from "@/lib/analytics/client";
import { useCookieConsent } from "@/hooks/useCookieConsent";

const seen = new Set<string>();

/**
 * One catalog_impression per slug per tab session, when the card enters view.
 */
export function useCatalogImpression(
  slug: string,
  ref: RefObject<Element | null>
): void {
  const { analytics } = useCookieConsent();

  useEffect(() => {
    const node = ref.current;
    if (!analytics || !node || !slug || seen.has(slug)) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        if (seen.has(slug)) return;
        seen.add(slug);
        trackAnalyticsEvents([{ kind: "catalog_impression", product_slug: slug }]);
        observer.disconnect();
      },
      { threshold: 0.45 }
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, [analytics, ref, slug]);
}
