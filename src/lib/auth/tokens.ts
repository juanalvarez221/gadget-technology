/**
 * Unverified JWT inspection.
 *
 * Only used to decide *whether* to attempt a refresh (an optimistic check).
 * Authorization always goes through `supabase.auth.getUser(accessToken)`, which
 * verifies the signature against the auth server. Never trust these claims for
 * access decisions.
 */

function decodeBase64Url(segment: string): string | null {
  try {
    const padded = segment.replace(/-/g, "+").replace(/_/g, "/");
    const withPadding = padded.padEnd(
      padded.length + ((4 - (padded.length % 4)) % 4),
      "="
    );
    if (typeof atob === "function") {
      return atob(withPadding);
    }
    return Buffer.from(withPadding, "base64").toString("utf8");
  } catch {
    return null;
  }
}

/** Seconds-since-epoch `exp` claim, or null when unreadable. */
export function readTokenExpiry(token: string | undefined | null): number | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length < 2) return null;
  const json = decodeBase64Url(parts[1]);
  if (!json) return null;
  try {
    const payload: unknown = JSON.parse(json);
    if (
      typeof payload === "object" &&
      payload !== null &&
      "exp" in payload &&
      typeof (payload as { exp: unknown }).exp === "number"
    ) {
      return (payload as { exp: number }).exp;
    }
  } catch {
    return null;
  }
  return null;
}

/** Treats unreadable tokens as expired so the refresh path runs. */
export function isTokenExpired(
  token: string | undefined | null,
  skewSeconds = 30,
  now = Date.now()
): boolean {
  const exp = readTokenExpiry(token);
  if (exp === null) return true;
  return exp * 1000 - skewSeconds * 1000 <= now;
}
