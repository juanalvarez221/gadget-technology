import "server-only";
import { createHash, randomInt, timingSafeEqual } from "node:crypto";
import { getDb } from "@/lib/db/client.server";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";
import { logger } from "@/lib/observability/logger";

/**
 * Progressive account lockout for password sign-in.
 *
 * Subject is always a SHA-256 hex of the normalized email — never store the
 * address. Persistence prefers Postgres (`auth_login_guards`); memory is the
 * fallback when the admin DB client is unavailable.
 *
 * Passwords are NEVER stored here. Hashing of credentials is owned entirely by
 * `session.server.ts` (argon2). This module only counts failed attempts.
 */

const MEMORY = new Map<
  string,
  { failedCount: number; windowStartedAt: number; lockedUntil: number | null }
>();

export function hashAuthSubject(email: string): string {
  return createHash("sha256").update(email.trim().toLowerCase()).digest("hex");
}

function thresholds() {
  const env = getServerEnv();
  return {
    /** Failures inside the window before a lock engages. */
    maxFailures: env.authLockoutMaxFailures,
    /** Sliding window for counting failures (ms). */
    windowMs: env.authLockoutWindowMinutes * 60_000,
    /** Base lock duration (ms); doubles each time the lock re-triggers. */
    baseLockMs: env.authLockoutBaseMinutes * 60_000,
    maxLockMs: env.authLockoutMaxMinutes * 60_000,
  };
}

function lockDurationMs(failedCount: number, base: number, max: number): number {
  const steps = Math.max(0, Math.floor((failedCount - 1) / 5));
  return Math.min(max, base * 2 ** steps);
}

export interface LockoutStatus {
  locked: boolean;
  retryAfterSec: number;
}

export async function getLoginLockoutStatus(email: string): Promise<LockoutStatus> {
  const subject = hashAuthSubject(email);
  const now = Date.now();

  if (hasDatabaseEnv()) {
    try {
      const { data } = await getDb()
        .from<{ locked_until: string | null }>("auth_login_guards")
        .select("locked_until")
        .eq("subject_hash", subject)
        .maybeSingle();
      if (data?.locked_until) {
        const until = Date.parse(data.locked_until);
        if (Number.isFinite(until) && until > now) {
          return {
            locked: true,
            retryAfterSec: Math.max(1, Math.ceil((until - now) / 1000)),
          };
        }
      }
      return { locked: false, retryAfterSec: 0 };
    } catch {
      // fall through to memory
    }
  }

  const row = MEMORY.get(subject);
  if (row?.lockedUntil && row.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((row.lockedUntil - now) / 1000)),
    };
  }
  return { locked: false, retryAfterSec: 0 };
}

export async function recordLoginFailure(email: string): Promise<LockoutStatus> {
  const subject = hashAuthSubject(email);
  const { maxFailures, windowMs, baseLockMs, maxLockMs } = thresholds();
  const now = Date.now();

  if (hasDatabaseEnv()) {
    try {
      const sb = getDb();
      const { data: existing } = await sb
        .from<{
          failed_count: number;
          window_started_at: string;
          locked_until: string | null;
        }>("auth_login_guards")
        .select("failed_count, window_started_at, locked_until")
        .eq("subject_hash", subject)
        .maybeSingle();

      let failedCount = existing?.failed_count ?? 0;
      let windowStartedAt = existing?.window_started_at
        ? Date.parse(existing.window_started_at)
        : now;

      if (!Number.isFinite(windowStartedAt) || now - windowStartedAt > windowMs) {
        failedCount = 0;
        windowStartedAt = now;
      }

      failedCount += 1;
      let lockedUntil: string | null = existing?.locked_until ?? null;
      if (existing?.locked_until) {
        const prev = Date.parse(existing.locked_until);
        if (Number.isFinite(prev) && prev > now) {
          lockedUntil = existing.locked_until;
        } else if (failedCount >= maxFailures) {
          lockedUntil = new Date(
            now + lockDurationMs(failedCount, baseLockMs, maxLockMs)
          ).toISOString();
        } else {
          lockedUntil = null;
        }
      } else if (failedCount >= maxFailures) {
        lockedUntil = new Date(
          now + lockDurationMs(failedCount, baseLockMs, maxLockMs)
        ).toISOString();
      }

      await sb.from("auth_login_guards").upsert(
        {
          subject_hash: subject,
          failed_count: failedCount,
          window_started_at: new Date(windowStartedAt).toISOString(),
          locked_until: lockedUntil,
          updated_at: new Date().toISOString(),
        },
        { onConflict: "subject_hash" }
      );

      if (lockedUntil) {
        const until = Date.parse(lockedUntil);
        if (until > now) {
          return {
            locked: true,
            retryAfterSec: Math.max(1, Math.ceil((until - now) / 1000)),
          };
        }
      }
      return { locked: false, retryAfterSec: 0 };
    } catch (error) {
      logger.warn("auth.lockout_persist_failed", {
        message: error instanceof Error ? error.message : "unknown",
      });
    }
  }

  let row = MEMORY.get(subject);
  if (!row || now - row.windowStartedAt > windowMs) {
    row = { failedCount: 0, windowStartedAt: now, lockedUntil: null };
  }
  row.failedCount += 1;
  if (row.lockedUntil && row.lockedUntil > now) {
    // already locked
  } else if (row.failedCount >= maxFailures) {
    row.lockedUntil = now + lockDurationMs(row.failedCount, baseLockMs, maxLockMs);
  } else {
    row.lockedUntil = null;
  }
  MEMORY.set(subject, row);

  if (row.lockedUntil && row.lockedUntil > now) {
    return {
      locked: true,
      retryAfterSec: Math.max(1, Math.ceil((row.lockedUntil - now) / 1000)),
    };
  }
  return { locked: false, retryAfterSec: 0 };
}

export async function clearLoginFailures(email: string): Promise<void> {
  const subject = hashAuthSubject(email);
  MEMORY.delete(subject);
  if (!hasDatabaseEnv()) return;
  try {
    await getDb()
      .from("auth_login_guards")
      .delete()
      .eq("subject_hash", subject);
  } catch {
    // best-effort
  }
}

/** Constant-ish delay so timing leaks less about user existence / password. */
export async function authFailureDelay(): Promise<void> {
  const ms = randomInt(120, 280);
  await new Promise((resolve) => setTimeout(resolve, ms));
}

/** Compare honeypot without short-circuit timing on length (best-effort). */
export function honeypotTriggered(value: unknown): boolean {
  if (typeof value !== "string") return false;
  const filled = value.trim().length > 0;
  // Touch a dummy compare so empty vs non-empty paths are closer.
  const a = Buffer.from(filled ? "1" : "0");
  const b = Buffer.from("0");
  try {
    timingSafeEqual(a, b);
  } catch {
    // length mismatch — treat as triggered only if filled
  }
  return filled;
}

/** Test helper. */
export function resetLoginGuardsForTests(): void {
  MEMORY.clear();
}
