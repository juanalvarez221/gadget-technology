"use client";

import { useSyncExternalStore } from "react";
import {
  hasAnalyticsConsent,
  hasDecidedCookieConsent,
  subscribeCookieConsent,
} from "@/lib/consent/cookieConsent";

function snapshotDecided(): boolean {
  return hasDecidedCookieConsent();
}

function snapshotAnalytics(): boolean {
  return hasAnalyticsConsent();
}

const serverFalse = () => false;

export function useCookieConsent() {
  const decided = useSyncExternalStore(
    subscribeCookieConsent,
    snapshotDecided,
    serverFalse
  );
  const analytics = useSyncExternalStore(
    subscribeCookieConsent,
    snapshotAnalytics,
    serverFalse
  );
  return { decided, analytics };
}
