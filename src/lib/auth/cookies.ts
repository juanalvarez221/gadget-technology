/**
 * Session cookie names and attributes.
 *
 * Pure module (no `server-only`) so `proxy.ts` can read the same names the
 * server session layer writes. Values are opaque Supabase tokens and are never
 * exposed to client JavaScript: every cookie is HttpOnly.
 */

export const ACCESS_TOKEN_COOKIE = "gt_access_token";
export const REFRESH_TOKEN_COOKIE = "gt_refresh_token";

/** Refresh tokens are long-lived; the access token carries the real expiry. */
export const REFRESH_TOKEN_MAX_AGE_SEC = 60 * 60 * 24 * 30;

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "lax";
  path: "/";
  maxAge: number;
}

export function sessionCookieOptions(maxAge: number): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge,
  };
}
