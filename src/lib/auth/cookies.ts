/**
 * Session cookie names and attributes.
 *
 * Pure module (no `server-only`) so `proxy.ts` can read the same names the
 * server session layer writes. The value is an opaque random token — never a
 * JWT — and is never exposed to client JavaScript (HttpOnly).
 */

export const SESSION_COOKIE = "gt_session";

/** Session lifetime (30 days). Sliding expiry is refreshed on activity. */
export const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 30;

export interface SessionCookieOptions {
  httpOnly: true;
  secure: boolean;
  sameSite: "strict";
  path: "/";
  maxAge: number;
}

export function sessionCookieOptions(maxAge: number): SessionCookieOptions {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
    path: "/",
    maxAge,
  };
}
