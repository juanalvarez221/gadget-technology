"use client";

import { useEffect, useRef } from "react";
import { trackAnalyticsEvents } from "@/lib/analytics/client";

interface ProductEngagementTrackerProps {
  productSlug: string;
}

/**
 * Records a product_view on mount and a product_dwell on hide/unmount.
 * Uses Visibility API so background tabs do not inflate dwell time.
 */
export function ProductEngagementTracker({
  productSlug,
}: ProductEngagementTrackerProps) {
  const startedAt = useRef<number>(0);
  const visibleMs = useRef(0);
  const lastVisibleAt = useRef<number>(0);
  const sentDwell = useRef(false);

  useEffect(() => {
    startedAt.current = Date.now();
    visibleMs.current = 0;
    lastVisibleAt.current = Date.now();
    sentDwell.current = false;

    trackAnalyticsEvents([
      {
        kind: "product_view",
        product_slug: productSlug,
      },
    ]);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        visibleMs.current += Math.max(0, Date.now() - lastVisibleAt.current);
      } else {
        lastVisibleAt.current = Date.now();
      }
    };

    const flushDwell = () => {
      if (sentDwell.current) return;
      if (document.visibilityState === "visible") {
        visibleMs.current += Math.max(0, Date.now() - lastVisibleAt.current);
      }
      const dwell = Math.min(Math.max(visibleMs.current, 0), 3_600_000);
      if (dwell < 500) return;
      sentDwell.current = true;
      trackAnalyticsEvents(
        [
          {
            kind: "product_dwell",
            product_slug: productSlug,
            dwell_ms: dwell,
          },
        ],
        { unload: true }
      );
    };

    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", flushDwell);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", flushDwell);
      flushDwell();
    };
  }, [productSlug]);

  return null;
}
