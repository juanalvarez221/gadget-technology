/**
 * Client-side engagement beacon (views + dwell).
 * Opaque keys only. no PII. Failures are silent.
 * Does not persist identity or send events until analytics consent is granted.
 */

import type { AnalyticsEventKind } from "@/lib/analytics/kinds";
import { hasAnalyticsConsent } from "@/lib/consent/cookieConsent";

const SESSION_KEY = "gt_analytics_sid";
const VISITOR_KEY = "gt_analytics_vid";

let ephemeralSession: string | null = null;
let ephemeralVisitor: string | null = null;

function randomKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 12)}`;
}

function readOrCreate(storage: Storage, key: string): string {
  try {
    const existing = storage.getItem(key);
    if (existing && existing.length >= 8) return existing.slice(0, 128);
    const next = randomKey();
    storage.setItem(key, next);
    return next;
  } catch {
    return randomKey();
  }
}

export function getAnalyticsIdentity(): {
  session_key: string;
  visitor_key: string;
} {
  if (typeof window === "undefined") {
    return { session_key: "ssr", visitor_key: "ssr" };
  }
  if (!hasAnalyticsConsent()) {
    ephemeralSession ??= randomKey();
    ephemeralVisitor ??= randomKey();
    return { session_key: ephemeralSession, visitor_key: ephemeralVisitor };
  }
  return {
    session_key: readOrCreate(window.sessionStorage, SESSION_KEY),
    visitor_key: readOrCreate(window.localStorage, VISITOR_KEY),
  };
}

export interface TrackEventInput {
  kind: AnalyticsEventKind;
  product_slug?: string;
  dwell_ms?: number;
  quantity?: number;
  path?: string;
  props?: Record<string, unknown>;
}

function postEvents(body: string, unload: boolean): void {
  try {
    if (unload && navigator.sendBeacon) {
      const blob = new Blob([body], { type: "application/json" });
      const queued = navigator.sendBeacon("/api/analytics/events", blob);
      if (queued) return;
    }
  } catch {
    // fall through to fetch
  }

  void fetch("/api/analytics/events", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body,
    keepalive: true,
    credentials: "same-origin",
  }).catch(() => undefined);
}

export function trackAnalyticsEvents(
  events: TrackEventInput[],
  options?: { unload?: boolean }
): void {
  if (typeof window === "undefined" || events.length === 0) return;
  if (!hasAnalyticsConsent()) return;

  const identity = getAnalyticsIdentity();
  const body = JSON.stringify({
    events: events.map((event) => ({
      ...event,
      ...identity,
      path: event.path ?? window.location.pathname,
      occurred_at: new Date().toISOString(),
    })),
  });

  postEvents(body, options?.unload === true);
}
