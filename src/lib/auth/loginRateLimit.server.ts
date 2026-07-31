import "server-only";
import { createHash } from "node:crypto";
import { getServerEnv } from "@/lib/env.server";

/**
 * Brute-force throttle for password sign-in.
 *
 * Uses Upstash when configured, otherwise an in-process sliding window that
 * still adds friction in dev and CI. Identifiers are hashed so no email ever
 * reaches Redis or a log line.
 */

const WINDOW_MS = 60_000;

interface Attempt {
  timestamps: number[];
}

const buckets = new Map<string, Attempt>();

export interface LoginThrottleResult {
  allowed: boolean;
  retryAfterSec: number;
}

export function hashLoginIdentifier(value: string): string {
  return createHash("sha256").update(value.toLowerCase()).digest("hex").slice(0, 32);
}

function memoryThrottle(key: string, limit: number): LoginThrottleResult {
  const now = Date.now();
  let bucket = buckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    buckets.set(key, bucket);
  }
  bucket.timestamps = bucket.timestamps.filter((t) => now - t < WINDOW_MS);
  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    return {
      allowed: false,
      retryAfterSec: Math.max(1, Math.ceil((oldest + WINDOW_MS - now) / 1000)),
    };
  }
  bucket.timestamps.push(now);
  return { allowed: true, retryAfterSec: 0 };
}

function hasUpstashEnv(): boolean {
  const env = getServerEnv();
  return Boolean(env.upstashRedisRestUrl && env.upstashRedisRestToken);
}

type Limiter = {
  limit: (id: string) => Promise<{ success: boolean; reset: number }>;
};

let limiter: Limiter | null = null;

async function getLimiter(limit: number): Promise<Limiter> {
  if (limiter) return limiter;
  const env = getServerEnv();
  const { Ratelimit } = await import("@upstash/ratelimit");
  const { Redis } = await import("@upstash/redis");
  limiter = new Ratelimit({
    redis: new Redis({
      url: env.upstashRedisRestUrl!,
      token: env.upstashRedisRestToken!,
    }),
    limiter: Ratelimit.slidingWindow(limit, "60 s"),
    prefix: "gadget:login",
    analytics: false,
  });
  return limiter;
}

/** Checks IP and account buckets; either one can block the attempt. */
export async function checkLoginThrottle(input: {
  ip: string;
  email: string;
}): Promise<LoginThrottleResult> {
  const limit = getServerEnv().rateLimitLoginPerMinute;
  const identifiers = [
    `ip:${hashLoginIdentifier(input.ip || "unknown")}`,
    `acct:${hashLoginIdentifier(input.email)}`,
  ];

  if (!hasUpstashEnv()) {
    for (const id of identifiers) {
      const result = memoryThrottle(id, limit);
      if (!result.allowed) return result;
    }
    return { allowed: true, retryAfterSec: 0 };
  }

  try {
    const upstash = await getLimiter(limit);
    for (const id of identifiers) {
      const result = await upstash.limit(id);
      if (!result.success) {
        return {
          allowed: false,
          retryAfterSec: Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)),
        };
      }
    }
    return { allowed: true, retryAfterSec: 0 };
  } catch {
    return memoryThrottle(identifiers[0], limit);
  }
}

/** Test helper: clears in-process buckets. */
export function resetLoginThrottleForTests(): void {
  buckets.clear();
  limiter = null;
}
