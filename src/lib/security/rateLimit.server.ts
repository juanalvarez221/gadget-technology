import "server-only";

/**
 * Rate limiting for Inspector chat.
 * Uses Upstash when UPSTASH_REDIS_REST_URL + TOKEN are set; otherwise in-memory
 * sliding window (dev / CI) that still enforces limits.
 */

export interface RateLimitResult {
  success: boolean;
  limit: number;
  remaining: number;
  /** Unix ms when the window resets. */
  reset: number;
  /** Seconds until retry (for Retry-After). */
  retryAfterSec: number;
  backend: "upstash" | "memory";
}

interface MemoryBucket {
  timestamps: number[];
}

const memoryBuckets = new Map<string, MemoryBucket>();

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function windowMs(): number {
  return readPositiveInt("RATE_LIMIT_WINDOW_MS", 60_000);
}

function maxRequests(): number {
  return readPositiveInt("RATE_LIMIT_INSPECTOR_PER_MINUTE", 20);
}

function maxCheckoutRequests(): number {
  return readPositiveInt("RATE_LIMIT_CHECKOUT_PER_MINUTE", 10);
}

function maxAnalyticsRequests(): number {
  return readPositiveInt("RATE_LIMIT_ANALYTICS_PER_MINUTE", 60);
}

function hasUpstashEnv(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

function memoryLimit(identifier: string, limitOverride?: number): RateLimitResult {
  const limit = limitOverride ?? maxRequests();
  const window = windowMs();
  const now = Date.now();
  const key = `mem:${identifier}`;
  let bucket = memoryBuckets.get(key);
  if (!bucket) {
    bucket = { timestamps: [] };
    memoryBuckets.set(key, bucket);
  }

  bucket.timestamps = bucket.timestamps.filter((t) => now - t < window);
  if (bucket.timestamps.length >= limit) {
    const oldest = bucket.timestamps[0] ?? now;
    const reset = oldest + window;
    const retryAfterSec = Math.max(1, Math.ceil((reset - now) / 1000));
    return {
      success: false,
      limit,
      remaining: 0,
      reset,
      retryAfterSec,
      backend: "memory",
    };
  }

  bucket.timestamps.push(now);
  const remaining = Math.max(0, limit - bucket.timestamps.length);
  const oldest = bucket.timestamps[0] ?? now;
  return {
    success: true,
    limit,
    remaining,
    reset: oldest + window,
    retryAfterSec: 0,
    backend: "memory",
  };
}

interface SlidingWindowLimiter {
  limit: (id: string) => Promise<{
    success: boolean;
    limit: number;
    remaining: number;
    reset: number;
  }>;
}

let upstashLimiter: SlidingWindowLimiter | null = null;

async function getUpstashLimiter() {
  if (upstashLimiter) return upstashLimiter;
  const { Ratelimit } = await import("@upstash/ratelimit");
  const { Redis } = await import("@upstash/redis");
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
  const limit = maxRequests();
  const windowSec = Math.max(1, Math.ceil(windowMs() / 1000));
  upstashLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(limit, `${windowSec} s`),
    prefix: "gadget:inspector",
    analytics: false,
  });
  return upstashLimiter;
}

/**
 * Limit by IP and optional session key (hashed cookie / sid).
 * Both keys are checked when sessionKey is provided; either can block.
 */
export async function checkInspectorRateLimit(options: {
  ip: string;
  sessionKey?: string;
}): Promise<RateLimitResult> {
  const identifiers = [
    `ip:${options.ip || "unknown"}`,
    ...(options.sessionKey ? [`sid:${options.sessionKey}`] : []),
  ];

  if (!hasUpstashEnv()) {
    let worst: RateLimitResult | null = null;
    for (const id of identifiers) {
      const result = memoryLimit(id);
      if (!worst || (!result.success && worst.success)) worst = result;
      else if (!result.success && result.retryAfterSec > (worst.retryAfterSec ?? 0)) {
        worst = result;
      } else if (!worst) worst = result;
      if (!result.success) return result;
    }
    return worst ?? memoryLimit(identifiers[0]);
  }

  try {
    const limiter = await getUpstashLimiter();
    let worst: RateLimitResult | null = null;
    for (const id of identifiers) {
      const res = await limiter.limit(id);
      const retryAfterSec = res.success
        ? 0
        : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000));
      const mapped: RateLimitResult = {
        success: res.success,
        limit: res.limit,
        remaining: res.remaining,
        reset: res.reset,
        retryAfterSec,
        backend: "upstash",
      };
      if (!mapped.success) return mapped;
      worst = mapped;
    }
    return (
      worst ?? {
        success: true,
        limit: maxRequests(),
        remaining: maxRequests(),
        reset: Date.now() + windowMs(),
        retryAfterSec: 0,
        backend: "upstash",
      }
    );
  } catch (err) {
    console.error(
      "[rateLimit] upstash failed; falling back to memory",
      err instanceof Error ? err.message : err
    );
    return memoryLimit(identifiers[0]);
  }
}

let checkoutLimiter: SlidingWindowLimiter | null = null;
let analyticsLimiter: SlidingWindowLimiter | null = null;

async function getCheckoutUpstashLimiter() {
  if (checkoutLimiter) return checkoutLimiter;
  const { Ratelimit } = await import("@upstash/ratelimit");
  const { Redis } = await import("@upstash/redis");
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
  const windowSec = Math.max(1, Math.ceil(windowMs() / 1000));
  checkoutLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(maxCheckoutRequests(), `${windowSec} s`),
    prefix: "gadget:checkout",
    analytics: false,
  });
  return checkoutLimiter;
}

async function getAnalyticsUpstashLimiter() {
  if (analyticsLimiter) return analyticsLimiter;
  const { Ratelimit } = await import("@upstash/ratelimit");
  const { Redis } = await import("@upstash/redis");
  const redis = new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
  const windowSec = Math.max(1, Math.ceil(windowMs() / 1000));
  analyticsLimiter = new Ratelimit({
    redis,
    limiter: Ratelimit.slidingWindow(maxAnalyticsRequests(), `${windowSec} s`),
    prefix: "gadget:analytics",
    analytics: false,
  });
  return analyticsLimiter;
}

/** Stricter limiter for order creation: money endpoints are cheap to abuse. */
export async function checkCheckoutRateLimit(options: {
  ip: string;
}): Promise<RateLimitResult> {
  const identifier = `checkout:ip:${options.ip || "unknown"}`;

  if (!hasUpstashEnv()) return memoryLimit(identifier, maxCheckoutRequests());

  try {
    const limiter = await getCheckoutUpstashLimiter();
    const res = await limiter.limit(identifier);
    return {
      success: res.success,
      limit: res.limit,
      remaining: res.remaining,
      reset: res.reset,
      retryAfterSec: res.success
        ? 0
        : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000)),
      backend: "upstash",
    };
  } catch (err) {
    console.error(
      "[rateLimit] checkout upstash failed; falling back to memory",
      err instanceof Error ? err.message : err
    );
    return memoryLimit(identifier, maxCheckoutRequests());
  }
}

/** Separate bucket for analytics ingest — never share checkout quota. */
export async function checkAnalyticsRateLimit(options: {
  ip: string;
}): Promise<RateLimitResult> {
  const identifier = `analytics:ip:${options.ip || "unknown"}`;

  if (!hasUpstashEnv()) return memoryLimit(identifier, maxAnalyticsRequests());

  try {
    const limiter = await getAnalyticsUpstashLimiter();
    const res = await limiter.limit(identifier);
    return {
      success: res.success,
      limit: res.limit,
      remaining: res.remaining,
      reset: res.reset,
      retryAfterSec: res.success
        ? 0
        : Math.max(1, Math.ceil((res.reset - Date.now()) / 1000)),
      backend: "upstash",
    };
  } catch (err) {
    console.error(
      "[rateLimit] analytics upstash failed; falling back to memory",
      err instanceof Error ? err.message : err
    );
    return memoryLimit(identifier, maxAnalyticsRequests());
  }
}

/** Test helper: clear in-memory buckets between tests. */
export function resetMemoryRateLimitForTests() {
  memoryBuckets.clear();
  upstashLimiter = null;
  checkoutLimiter = null;
  analyticsLimiter = null;
}

/** Test helper: apply N hits for an identifier without going through Upstash. */
export function hitMemoryRateLimitForTests(identifier: string, times: number) {
  for (let i = 0; i < times; i++) {
    memoryLimit(identifier);
  }
}
