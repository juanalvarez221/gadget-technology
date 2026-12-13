import { afterEach, describe, expect, it, vi } from "vitest";
import {
  COOKIE_CONSENT_KEY,
  hasAnalyticsConsent,
  hasDecidedCookieConsent,
  isCookieBannerForced,
  openCookiePreferences,
  readCookieConsent,
  writeCookieConsent,
} from "@/lib/consent/cookieConsent";

describe("cookie consent", () => {
  afterEach(() => {
    window.localStorage.removeItem(COOKIE_CONSENT_KEY);
  });

  it("starts undecided, without analytics", () => {
    expect(hasDecidedCookieConsent()).toBe(false);
    expect(hasAnalyticsConsent()).toBe(false);
    expect(readCookieConsent()).toBeNull();
  });

  it("persists analytics authorization", () => {
    writeCookieConsent(true);
    expect(hasDecidedCookieConsent()).toBe(true);
    expect(hasAnalyticsConsent()).toBe(true);
    expect(readCookieConsent()?.analytics).toBe(true);
  });

  it("persists essential-only choice", () => {
    writeCookieConsent(false);
    expect(hasDecidedCookieConsent()).toBe(true);
    expect(hasAnalyticsConsent()).toBe(false);
  });

  it("reopens the banner after a decision", () => {
    writeCookieConsent(false);
    expect(isCookieBannerForced()).toBe(false);
    openCookiePreferences();
    expect(isCookieBannerForced()).toBe(true);
    writeCookieConsent(true);
    expect(isCookieBannerForced()).toBe(false);
  });
});

describe("analytics client respects consent", () => {
  afterEach(() => {
    window.localStorage.removeItem(COOKIE_CONSENT_KEY);
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("does not send events before consent", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const { trackAnalyticsEvents } = await import("@/lib/analytics/client");
    trackAnalyticsEvents([{ kind: "page_view" }]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("sends events after analytics consent", async () => {
    writeCookieConsent(true);
    const fetchMock = vi.fn().mockResolvedValue({ ok: true });
    vi.stubGlobal("fetch", fetchMock);
    vi.resetModules();
    const { trackAnalyticsEvents } = await import("@/lib/analytics/client");
    trackAnalyticsEvents([{ kind: "page_view", path: "/" }]);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const call = fetchMock.mock.calls[0];
    expect(call?.[0]).toBe("/api/analytics/events");
    const body = JSON.parse(String(call?.[1]?.body ?? "{}"));
    expect(body.events[0].kind).toBe("page_view");
    expect(body.events[0].session_key.length).toBeGreaterThanOrEqual(8);
  });
});
