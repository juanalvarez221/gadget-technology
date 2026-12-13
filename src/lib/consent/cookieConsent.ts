/**
 * Consentimiento de cookies (Ley 1581 / habeas data).
 * Las cookies esenciales (carrito, sesión, chat) no dependen de esto.
 * La analítica de uso solo corre si el visitante autorizó.
 */
export const COOKIE_CONSENT_KEY = "gt_cookie_consent";
export const COOKIE_CONSENT_VERSION = 1;
export const COOKIE_PREFERENCES_EVENT = "gt:cookie-preferences";

export interface CookieConsentRecord {
  version: number;
  analytics: boolean;
  decidedAt: string;
}

const listeners = new Set<() => void>();
let preferencesOpen = false;

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

function notify(): void {
  for (const listener of listeners) listener();
}

export function subscribeCookieConsent(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** El aviso está forzado (footer Cookies) aunque ya haya una decisión. */
export function isCookieBannerForced(): boolean {
  return preferencesOpen;
}

export function readCookieConsent(): CookieConsentRecord | null {
  if (!isBrowser()) return null;
  try {
    const raw = window.localStorage.getItem(COOKIE_CONSENT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CookieConsentRecord>;
    if (
      typeof parsed.version !== "number" ||
      typeof parsed.analytics !== "boolean" ||
      typeof parsed.decidedAt !== "string"
    ) {
      return null;
    }
    return {
      version: parsed.version,
      analytics: parsed.analytics,
      decidedAt: parsed.decidedAt,
    };
  } catch {
    return null;
  }
}

export function hasDecidedCookieConsent(): boolean {
  const record = readCookieConsent();
  return Boolean(record && record.version === COOKIE_CONSENT_VERSION);
}

export function hasAnalyticsConsent(): boolean {
  const record = readCookieConsent();
  return Boolean(
    record && record.version === COOKIE_CONSENT_VERSION && record.analytics
  );
}

export function writeCookieConsent(analytics: boolean): CookieConsentRecord {
  const record: CookieConsentRecord = {
    version: COOKIE_CONSENT_VERSION,
    analytics,
    decidedAt: new Date().toISOString(),
  };
  if (isBrowser()) {
    try {
      window.localStorage.setItem(COOKIE_CONSENT_KEY, JSON.stringify(record));
    } catch {
      // private mode / quota
    }
  }
  preferencesOpen = false;
  notify();
  return record;
}

/** Reabre el aviso para cambiar la preferencia. */
export function openCookiePreferences(): void {
  preferencesOpen = true;
  notify();
  if (isBrowser()) {
    window.dispatchEvent(new Event(COOKIE_PREFERENCES_EVENT));
  }
}
