import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { dbQueryOne, dbExecute } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  SESSION_COOKIE,
  SESSION_MAX_AGE_SEC,
  sessionCookieOptions,
} from "@/lib/auth/cookies";
import { hashPassword, verifyPassword } from "@/lib/auth/password.server";

/**
 * Opaque session cookies + Argon2id passwords stored in auth.users.
 * Cookie contents are never trusted as identity claims — every request
 * resolves the session row in Postgres.
 */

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

type UserRow = {
  id: string;
  email: string | null;
  encrypted_password: string;
  email_confirmed_at: string | null;
  last_sign_in_at: string | null;
  raw_user_meta_data: Record<string, unknown> | null;
  banned_until: string | null;
};

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function toSessionUser(row: {
  id: string;
  email: string | null;
  last_sign_in_at: string | null;
  raw_user_meta_data?: Record<string, unknown> | null;
}): SessionUser {
  const meta = row.raw_user_meta_data ?? {};
  const rawName = meta.display_name ?? meta.full_name;
  return {
    id: row.id,
    email: row.email,
    displayName: typeof rawName === "string" && rawName.trim() ? rawName.trim() : null,
    lastSignInAt: row.last_sign_in_at,
  };
}

export async function readSessionToken(): Promise<string | null> {
  const store = await cookies();
  return store.get(SESSION_COOKIE)?.value ?? null;
}

export async function writeSessionToken(token: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE, token, sessionCookieOptions(SESSION_MAX_AGE_SEC));
}

export async function clearSessionToken(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE);
}

export async function signInWithPassword(credentials: {
  email: string;
  password: string;
}): Promise<SignInResult> {
  if (!hasDatabaseEnv()) {
    return { ok: false, reason: "auth_unavailable" };
  }

  try {
    const email = credentials.email.trim().toLowerCase();
    const user = await dbQueryOne<UserRow>(
      `SELECT id, email, encrypted_password, email_confirmed_at, last_sign_in_at,
              raw_user_meta_data, banned_until
       FROM auth.users
       WHERE email = $1
       LIMIT 1`,
      [email]
    );

    if (!user) {
      // Constant-ish work to reduce timing oracle on missing users.
      await hashPassword(credentials.password);
      return { ok: false, reason: "invalid_credentials" };
    }

    if (user.banned_until && new Date(user.banned_until) > new Date()) {
      return { ok: false, reason: "invalid_credentials" };
    }

    if (!user.email_confirmed_at) {
      return { ok: false, reason: "email_not_confirmed" };
    }

    const valid = await verifyPassword(
      user.encrypted_password,
      credentials.password
    );
    if (!valid) {
      return { ok: false, reason: "invalid_credentials" };
    }

    const token = randomBytes(32).toString("base64url");
    const expiresAt = new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000);

    await dbExecute(
      `INSERT INTO public.sessions (user_id, token_hash, expires_at)
       VALUES ($1, $2, $3)`,
      [user.id, hashToken(token), expiresAt.toISOString()]
    );

    await dbExecute(
      `UPDATE auth.users SET last_sign_in_at = now(), updated_at = now() WHERE id = $1`,
      [user.id]
    );

    await writeSessionToken(token);
    return {
      ok: true,
      user: toSessionUser({
        ...user,
        last_sign_in_at: new Date().toISOString(),
      }),
    };
  } catch {
    return { ok: false, reason: "unknown" };
  }
}

export async function signOutCurrentSession(): Promise<void> {
  const token = await readSessionToken();
  if (token && hasDatabaseEnv()) {
    try {
      await dbExecute(
        `UPDATE public.sessions
         SET revoked_at = now()
         WHERE token_hash = $1 AND revoked_at IS NULL`,
        [hashToken(token)]
      );
    } catch {
      // Best-effort revocation.
    }
  }
  await clearSessionToken();
}

async function resolveUserFromToken(token: string): Promise<SessionUser | null> {
  const row = await dbQueryOne<{
    id: string;
    email: string | null;
    last_sign_in_at: string | null;
    raw_user_meta_data: Record<string, unknown> | null;
    session_id: string;
    expires_at: string;
  }>(
    `SELECT u.id, u.email, u.last_sign_in_at, u.raw_user_meta_data,
            s.id AS session_id, s.expires_at
     FROM public.sessions s
     JOIN auth.users u ON u.id = s.user_id
     WHERE s.token_hash = $1
       AND s.revoked_at IS NULL
       AND s.expires_at > now()
       AND (u.banned_until IS NULL OR u.banned_until <= now())
     LIMIT 1`,
    [hashToken(token)]
  );

  if (!row) return null;

  // Sliding expiration: extend when past halfway.
  const expiresAt = new Date(row.expires_at).getTime();
  const halfLife = SESSION_MAX_AGE_SEC * 1000 * 0.5;
  if (expiresAt - Date.now() < halfLife) {
    const next = new Date(Date.now() + SESSION_MAX_AGE_SEC * 1000);
    try {
      await dbExecute(
        `UPDATE public.sessions SET expires_at = $2 WHERE id = $1`,
        [row.session_id, next.toISOString()]
      );
      await writeSessionToken(token);
    } catch {
      // Read-only cookie store during RSC render — ignore.
    }
  }

  return toSessionUser(row);
}

export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  if (!hasDatabaseEnv()) return null;
  const token = await readSessionToken();
  if (!token) return null;
  try {
    return await resolveUserFromToken(token);
  } catch {
    return null;
  }
});

/** Create or update an ops user (scripts / admin bootstrap). */
export async function upsertAuthUser(input: {
  email: string;
  password: string;
  displayName?: string | null;
}): Promise<{ id: string; created: boolean }> {
  const email = input.email.trim().toLowerCase();
  const existing = await dbQueryOne<{ id: string }>(
    `SELECT id FROM auth.users WHERE email = $1`,
    [email]
  );
  const passwordHash = await hashPassword(input.password);
  const meta = input.displayName
    ? { display_name: input.displayName }
    : {};

  if (existing) {
    await dbExecute(
      `UPDATE auth.users
       SET encrypted_password = $2,
           raw_user_meta_data = CASE
             WHEN $3::text = '{}'::text THEN raw_user_meta_data
             ELSE $3::jsonb
           END,
           email_confirmed_at = COALESCE(email_confirmed_at, now()),
           updated_at = now()
       WHERE id = $1`,
      [existing.id, passwordHash, JSON.stringify(meta)]
    );
    return { id: existing.id, created: false };
  }

  const created = await dbQueryOne<{ id: string }>(
    `INSERT INTO auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data)
     VALUES ($1, $2, now(), $3::jsonb)
     RETURNING id`,
    [email, passwordHash, JSON.stringify(meta)]
  );
  if (!created) throw new Error("Failed to create auth user");
  return { id: created.id, created: true };
}

/** Soft-ban / revoke all sessions for a user. */
export async function revokeUserAccess(userId: string): Promise<void> {
  await dbExecute(
    `UPDATE auth.users SET banned_until = 'infinity'::timestamptz, updated_at = now() WHERE id = $1`,
    [userId]
  );
  await dbExecute(
    `UPDATE public.sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`,
    [userId]
  );
}
