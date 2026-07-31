import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/db/database.types";
import { hasSupabaseAuthEnv, requireSupabaseAuthEnv } from "@/lib/env.server";
import {
  ACCESS_TOKEN_COOKIE,
  REFRESH_TOKEN_COOKIE,
  REFRESH_TOKEN_MAX_AGE_SEC,
  sessionCookieOptions,
} from "@/lib/auth/cookies";
import { isTokenExpired, readTokenExpiry } from "@/lib/auth/tokens";

/**
 * Session management on top of `@supabase/supabase-js` only.
 *
 * Tokens live in HttpOnly cookies written by Server Actions and Route Handlers.
 * Identity is always resolved with `auth.getUser(accessToken)`, which verifies
 * the token against the auth server — cookie contents are never trusted as
 * claims. There is no `@supabase/ssr` dependency and no browser-readable token.
 */

export interface SessionTokens {
  accessToken: string;
  refreshToken: string;
  /** Seconds-since-epoch when the access token expires, when known. */
  expiresAt: number | null;
}

export interface SessionUser {
  id: string;
  email: string | null;
  displayName: string | null;
  lastSignInAt: string | null;
}

export type SignInFailure =
  | "invalid_credentials"
  | "email_not_confirmed"
  | "auth_unavailable"
  | "unknown";

export type SignInResult =
  | { ok: true; user: SessionUser }
  | { ok: false; reason: SignInFailure };

/**
 * Stateless auth client: never persists or refreshes on its own, so it cannot
 * leak session state between requests in a long-lived server process.
 */
function createAuthClient(): SupabaseClient<Database> {
  const { url, anonKey } = requireSupabaseAuthEnv();
  return createClient<Database>(url, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
}

function toSessionUser(user: {
  id: string;
  email?: string | null;
  last_sign_in_at?: string | null;
  user_metadata?: Record<string, unknown> | null;
}): SessionUser {
  const rawName = user.user_metadata?.display_name ?? user.user_metadata?.full_name;
  return {
    id: user.id,
    email: user.email ?? null,
    displayName: typeof rawName === "string" && rawName.trim() ? rawName.trim() : null,
    lastSignInAt: user.last_sign_in_at ?? null,
  };
}

export async function readSessionTokens(): Promise<SessionTokens | null> {
  const store = await cookies();
  const accessToken = store.get(ACCESS_TOKEN_COOKIE)?.value;
  const refreshToken = store.get(REFRESH_TOKEN_COOKIE)?.value;
  if (!accessToken || !refreshToken) return null;
  return { accessToken, refreshToken, expiresAt: readTokenExpiry(accessToken) };
}

/** Writes both cookies. Only valid from Server Actions and Route Handlers. */
export async function writeSessionTokens(tokens: {
  accessToken: string;
  refreshToken: string;
}): Promise<void> {
  const store = await cookies();
  const exp = readTokenExpiry(tokens.accessToken);
  const accessMaxAge = exp
    ? Math.max(60, exp - Math.floor(Date.now() / 1000))
    : 60 * 60;
  store.set(ACCESS_TOKEN_COOKIE, tokens.accessToken, sessionCookieOptions(accessMaxAge));
  store.set(
    REFRESH_TOKEN_COOKIE,
    tokens.refreshToken,
    sessionCookieOptions(REFRESH_TOKEN_MAX_AGE_SEC)
  );
}

/**
 * Best-effort variant used while rendering. Server Components cannot mutate
 * cookies; when that happens the refreshed tokens are still used for the
 * current request and the browser keeps the old pair until the next action.
 */
async function persistRotatedTokens(tokens: {
  accessToken: string;
  refreshToken: string;
}): Promise<void> {
  try {
    await writeSessionTokens(tokens);
  } catch {
    // Read-only cookie store (render phase). Not an error.
  }
}

export async function clearSessionTokens(): Promise<void> {
  const store = await cookies();
  store.delete(ACCESS_TOKEN_COOKIE);
  store.delete(REFRESH_TOKEN_COOKIE);
}

function mapSignInError(message: string | undefined, code: string | undefined): SignInFailure {
  const haystack = `${code ?? ""} ${message ?? ""}`.toLowerCase();
  if (haystack.includes("email_not_confirmed") || haystack.includes("not confirmed")) {
    return "email_not_confirmed";
  }
  if (haystack.includes("invalid") || haystack.includes("credentials")) {
    return "invalid_credentials";
  }
  return "unknown";
}

export async function signInWithPassword(credentials: {
  email: string;
  password: string;
}): Promise<SignInResult> {
  if (!hasSupabaseAuthEnv()) {
    return { ok: false, reason: "auth_unavailable" };
  }

  let client: SupabaseClient<Database>;
  try {
    client = createAuthClient();
  } catch {
    return { ok: false, reason: "auth_unavailable" };
  }

  const { data, error } = await client.auth.signInWithPassword({
    email: credentials.email,
    password: credentials.password,
  });

  if (error || !data.session || !data.user) {
    return { ok: false, reason: mapSignInError(error?.message, error?.code) };
  }

  await writeSessionTokens({
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  });

  return { ok: true, user: toSessionUser(data.user) };
}

/** Revokes the refresh token server-side, then clears cookies either way. */
export async function signOutCurrentSession(): Promise<void> {
  const tokens = await readSessionTokens();
  if (tokens && hasSupabaseAuthEnv()) {
    try {
      const client = createAuthClient();
      await client.auth.setSession({
        access_token: tokens.accessToken,
        refresh_token: tokens.refreshToken,
      });
      await client.auth.signOut({ scope: "local" });
    } catch {
      // Revocation is best-effort; cookie removal below is what logs the user out.
    }
  }
  await clearSessionTokens();
}

async function resolveUser(tokens: SessionTokens): Promise<SessionUser | null> {
  let client: SupabaseClient<Database>;
  try {
    client = createAuthClient();
  } catch {
    return null;
  }

  if (!isTokenExpired(tokens.accessToken)) {
    const { data, error } = await client.auth.getUser(tokens.accessToken);
    if (!error && data.user) return toSessionUser(data.user);
  }

  const { data, error } = await client.auth.refreshSession({
    refresh_token: tokens.refreshToken,
  });
  if (error || !data.session || !data.user) return null;

  await persistRotatedTokens({
    accessToken: data.session.access_token,
    refreshToken: data.session.refresh_token,
  });
  return toSessionUser(data.user);
}

/**
 * Verified session user for the current request, memoized for the render pass.
 * Returns null when unauthenticated or when Supabase Auth is not configured.
 */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!hasSupabaseAuthEnv()) return null;
  const tokens = await readSessionTokens();
  if (!tokens) return null;
  return resolveUser(tokens);
});
