/**
 * Canonical URL helpers.
 *
 * `NEXT_PUBLIC_SITE_URL` is the single source of truth for the public origin.
 * When it is missing we fall back to localhost instead of guessing a domain,
 * so a misconfigured deploy produces obviously-wrong URLs rather than silently
 * pointing crawlers at someone else's host.
 */

export const FALLBACK_SITE_URL = "http://localhost:3000";

/** Imagen 1200×630 para compartir (ver app/og/route.tsx). */
export const DEFAULT_OG_IMAGE = {
  url: "/og",
  width: 1200,
  height: 630,
  alt: "Gadget Technology: portátiles y tecnología en Medellín con envío a toda Colombia",
} as const;

/** Paths that must never be indexed: operational, auth or transactional. */
export const NON_INDEXABLE_PATHS = [
  "/api/",
  "/auth/",
  "/dashboard",
  "/checkout",
  "/encuesta",
  "/pedido",
] as const;

export function getSiteOrigin(
  env: Record<string, string | undefined> = process.env
): string {
  const raw = env.NEXT_PUBLIC_SITE_URL?.trim();
  if (raw) {
    try {
      return new URL(raw).origin;
    } catch {
      // Malformed env: fall through to the localhost default.
    }
  }
  return FALLBACK_SITE_URL;
}

/** True when the deploy knows its own public origin. */
export function hasConfiguredSiteUrl(
  env: Record<string, string | undefined> = process.env
): boolean {
  return getSiteOrigin(env) !== FALLBACK_SITE_URL;
}

export function absoluteUrl(
  path: string,
  env: Record<string, string | undefined> = process.env
): string {
  const origin = getSiteOrigin(env);
  if (!path || path === "/") return origin;
  return `${origin}${path.startsWith("/") ? path : `/${path}`}`;
}

export function isIndexablePath(path: string): boolean {
  return !NON_INDEXABLE_PATHS.some((blocked) => path.startsWith(blocked));
}
