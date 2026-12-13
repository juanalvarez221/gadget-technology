import "server-only";
import { getServerEnv } from "@/lib/env.server";

/**
 * Shared request gateway for public storefront POSTs.
 * Origin allowlist + early Content-Length rejection (DoS / CSRF).
 */

function parseAllowedOrigins(): string[] {
  const env = getServerEnv();
  const site = env.publicSiteUrl;
  const extras = (process.env.AI_ALLOWED_ORIGINS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  const list = new Set<string>();
  if (site) {
    try {
      list.add(new URL(site).origin);
    } catch {
      /* ignore */
    }
  }
  for (const e of extras) {
    try {
      list.add(new URL(e).origin);
    } catch {
      list.add(e.replace(/\/$/, ""));
    }
  }
  list.add("http://localhost:3000");
  list.add("http://127.0.0.1:3000");
  list.add("http://localhost:3100");
  list.add("http://127.0.0.1:3100");
  return [...list];
}

function requireSameOrigin(): boolean {
  const raw = (process.env.AI_REQUIRE_SAME_ORIGIN ?? "").trim().toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off" || raw === "no") return false;
  if (raw === "1" || raw === "true" || raw === "on" || raw === "yes") return true;
  return process.env.NODE_ENV === "production";
}

export type GuardResult =
  | { ok: true }
  | { ok: false; status: number; message: string };

/**
 * Reject cross-site browser POSTs when same-origin is required (prod default).
 */
export function assertSameOriginRequest(request: Request): GuardResult {
  if (!requireSameOrigin()) return { ok: true };

  const allowed = parseAllowedOrigins();
  const origin = request.headers.get("origin");
  const referer = request.headers.get("referer");

  if (origin) {
    if (allowed.includes(origin)) return { ok: true };
    return { ok: false, status: 403, message: "Origen no permitido." };
  }

  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (allowed.includes(refOrigin)) return { ok: true };
    } catch {
      /* fall through */
    }
    return { ok: false, status: 403, message: "Referer no permitido." };
  }

  return {
    ok: false,
    status: 403,
    message: "Falta Origin de la solicitud.",
  };
}

/**
 * sendBeacon often omits Origin. Same-site (or no-cors "none" on some
 * navigations) is enough for anonymous analytics / cart beacons.
 */
export function assertSameOriginOrSameSiteBeacon(request: Request): GuardResult {
  const origin = assertSameOriginRequest(request);
  if (origin.ok) return origin;
  const site = request.headers.get("sec-fetch-site");
  if (site === "same-origin" || site === "same-site" || site === "none") {
    return { ok: true };
  }
  return origin;
}

/** Reject obviously oversized bodies before JSON parse. */
export function assertRequestBodyWithinLimit(
  request: Request,
  maxBytes: number
): GuardResult {
  const raw = request.headers.get("content-length");
  if (!raw) return { ok: true };
  const n = Number(raw);
  if (!Number.isFinite(n) || n < 0) return { ok: true };
  if (n > maxBytes) {
    return {
      ok: false,
      status: 413,
      message: "Payload demasiado grande.",
    };
  }
  return { ok: true };
}

export const BODY_LIMITS = {
  inspector: 48_000,
  checkout: 64_000,
  checkoutIdentity: 4_000,
  checkoutCoupon: 4_000,
  analytics: 32_000,
  webhook: 256_000,
  /** Multipart comprobante (JPEG/PNG/WebP/PDF) ~6 MB + overhead. */
  paymentProof: 7 * 1024 * 1024,
} as const;

export function redactForLogs(text: string, max = 200): string {
  return text
    .replace(/\b[\w.+-]+@[\w.-]+\.\w+\b/g, "[email]")
    .replace(/\b(?:\+?\d[\d\s().-]{7,}\d)\b/g, "[phone]")
    .replace(/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/g, "[card]")
    .slice(0, max);
}
