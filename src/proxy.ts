import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_TOKEN_COOKIE, REFRESH_TOKEN_COOKIE } from "@/lib/auth/cookies";
import { isTokenExpired } from "@/lib/auth/tokens";

/**
 * Optimistic gate for the admin surface.
 *
 * Lives next to `app/` (inside `src/`) so Next.js registers it. Runs on every
 * `/dashboard/**` request including prefetches, so it only reads cookies — no
 * database calls, no token verification. Its single job is to send visitors with
 * no usable session to the login page before rendering starts.
 *
 * The real authorization happens in `src/app/dashboard/layout.tsx` and in each
 * page via `requirePermission`, which verifies the token against the auth server
 * and reads roles. Never rely on this file for access control: Server Functions
 * are POSTs to their own route and a matcher change would silently remove
 * coverage.
 */
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  const accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value;

  // A refresh token is enough — the server session layer rotates the pair. An
  // unexpired access token also passes so a mid-flight rotation is not punished.
  const hasUsableSession = Boolean(refreshToken) || !isTokenExpired(accessToken);

  if (!hasUsableSession) {
    const loginUrl = new URL("/auth/login", request.url);
    loginUrl.searchParams.set("next", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard", "/dashboard/:path*"],
};
