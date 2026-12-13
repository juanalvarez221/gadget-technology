"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { trackAnalyticsEvents } from "@/lib/analytics/client";
import { useCookieConsent } from "@/hooks/useCookieConsent";

/**
 * Page view + dwell for storefront routes, gated by analytics consent.
 */
export function SiteEngagementTracker() {
  const pathname = usePathname() ?? "/";
  const { analytics } = useCookieConsent();
  const startedAt = useRef(0);
  const visibleMs = useRef(0);
  const lastVisibleAt = useRef(0);
  const sentDwell = useRef(false);
  const pathRef = useRef(pathname);

  useEffect(() => {
    pathRef.current = pathname;
  }, [pathname]);

  useEffect(() => {
    if (!analytics) return;

    startedAt.current = Date.now();
    visibleMs.current = 0;
    lastVisibleAt.current = Date.now();
    sentDwell.current = false;

    trackAnalyticsEvents([
      {
        kind: "page_view",
        path: pathname,
      },
    ]);

    const onVisibility = () => {
      if (document.visibilityState === "hidden") {
        visibleMs.current += Math.max(0, Date.now() - lastVisibleAt.current);
      } else {
        lastVisibleAt.current = Date.now();
      }
    };

    const flushDwell = (unload = false) => {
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
            kind: "page_dwell",
            path: pathRef.current,
            dwell_ms: dwell,
          },
        ],
        { unload }
      );
    };

    document.addEventListener("visibilitychange", onVisibility);
    const onPageHide = () => flushDwell(true);
    window.addEventListener("pagehide", onPageHide);

    return () => {
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      flushDwell(false);
    };
  }, [analytics, pathname]);

  return null;
}
