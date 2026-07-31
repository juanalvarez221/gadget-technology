import "server-only";

/**
 * AI cost guard: daily USD budget, max tokens per request, circuit breaker.
 * Uses Redis when Upstash env is present; otherwise in-memory (dev / CI).
 */

export interface CostGuardStatus {
  allowed: boolean;
  reason?: "budget_exceeded" | "circuit_open" | "max_tokens";
  spentUsd: number;
  budgetUsd: number;
  consecutiveFailures: number;
  backend: "upstash" | "memory";
}

interface MemoryState {
  dayKey: string;
  spentUsd: number;
  consecutiveFailures: number;
  circuitOpenedAt: number | null;
}

const memory: MemoryState = {
  dayKey: "",
  spentUsd: 0,
  consecutiveFailures: 0,
  circuitOpenedAt: null,
};

function readPositiveNumber(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

function readPositiveInt(name: string, fallback: number): number {
  return Math.floor(readPositiveNumber(name, fallback));
}

function utcDayKey(d = new Date()): string {
  return d.toISOString().slice(0, 10);
}

function dailyBudgetUsd(): number {
  return readPositiveNumber("AI_DAILY_BUDGET_USD", 5);
}

function maxFailures(): number {
  return readPositiveInt("AI_CIRCUIT_BREAKER_FAILURES", 5);
}

function circuitCooldownMs(): number {
  return readPositiveInt("AI_CIRCUIT_COOLDOWN_MS", 60_000);
}

function hasUpstashEnv(): boolean {
  return Boolean(
    process.env.UPSTASH_REDIS_REST_URL?.trim() &&
      process.env.UPSTASH_REDIS_REST_TOKEN?.trim()
  );
}

function ensureMemoryDay() {
  const today = utcDayKey();
  if (memory.dayKey !== today) {
    memory.dayKey = today;
    memory.spentUsd = 0;
  }
}

function memoryCircuitOpen(): boolean {
  if (memory.circuitOpenedAt == null) return false;
  if (Date.now() - memory.circuitOpenedAt >= circuitCooldownMs()) {
    memory.circuitOpenedAt = null;
    memory.consecutiveFailures = 0;
    return false;
  }
  return true;
}

async function getRedis() {
  const { Redis } = await import("@upstash/redis");
  return new Redis({
    url: process.env.UPSTASH_REDIS_REST_URL!,
    token: process.env.UPSTASH_REDIS_REST_TOKEN!,
  });
}

function redisKeys(day = utcDayKey()) {
  return {
    spend: `gadget:ai:spend:${day}`,
    failures: `gadget:ai:failures`,
    circuit: `gadget:ai:circuit`,
  };
}

export function getMaxTokensPerRequest(): number {
  return readPositiveInt("OPENAI_MAX_TOKENS", 800);
}

/**
 * Check whether an OpenAI call is allowed under budget + circuit breaker.
 */
export async function checkAiCostGuard(): Promise<CostGuardStatus> {
  const budgetUsd = dailyBudgetUsd();

  if (!hasUpstashEnv()) {
    ensureMemoryDay();
    if (memoryCircuitOpen()) {
      return {
        allowed: false,
        reason: "circuit_open",
        spentUsd: memory.spentUsd,
        budgetUsd,
        consecutiveFailures: memory.consecutiveFailures,
        backend: "memory",
      };
    }
    if (memory.spentUsd >= budgetUsd) {
      return {
        allowed: false,
        reason: "budget_exceeded",
        spentUsd: memory.spentUsd,
        budgetUsd,
        consecutiveFailures: memory.consecutiveFailures,
        backend: "memory",
      };
    }
    return {
      allowed: true,
      spentUsd: memory.spentUsd,
      budgetUsd,
      consecutiveFailures: memory.consecutiveFailures,
      backend: "memory",
    };
  }

  try {
    const redis = await getRedis();
    const keys = redisKeys();
    const [spentRaw, failuresRaw, circuitRaw] = await Promise.all([
      redis.get<number | string | null>(keys.spend),
      redis.get<number | string | null>(keys.failures),
      redis.get<number | string | null>(keys.circuit),
    ]);
    const spentUsd = Number(spentRaw ?? 0) || 0;
    const consecutiveFailures = Number(failuresRaw ?? 0) || 0;
    const circuitOpenedAt = circuitRaw != null ? Number(circuitRaw) || null : null;

    if (
      circuitOpenedAt != null &&
      Date.now() - circuitOpenedAt < circuitCooldownMs()
    ) {
      return {
        allowed: false,
        reason: "circuit_open",
        spentUsd,
        budgetUsd,
        consecutiveFailures,
        backend: "upstash",
      };
    }

    if (spentUsd >= budgetUsd) {
      return {
        allowed: false,
        reason: "budget_exceeded",
        spentUsd,
        budgetUsd,
        consecutiveFailures,
        backend: "upstash",
      };
    }

    return {
      allowed: true,
      spentUsd,
      budgetUsd,
      consecutiveFailures,
      backend: "upstash",
    };
  } catch (err) {
    console.error(
      "[costGuard] upstash failed; falling back to memory",
      err instanceof Error ? err.message : err
    );
    ensureMemoryDay();
    return {
      allowed: memory.spentUsd < budgetUsd && !memoryCircuitOpen(),
      reason:
        memory.spentUsd >= budgetUsd
          ? "budget_exceeded"
          : memoryCircuitOpen()
            ? "circuit_open"
            : undefined,
      spentUsd: memory.spentUsd,
      budgetUsd,
      consecutiveFailures: memory.consecutiveFailures,
      backend: "memory",
    };
  }
}

/** Record estimated USD spend after a successful OpenAI call. */
export async function recordAiSpend(costUsd: number): Promise<void> {
  const amount = Math.max(0, costUsd);
  if (amount === 0) return;

  if (!hasUpstashEnv()) {
    ensureMemoryDay();
    memory.spentUsd += amount;
    memory.consecutiveFailures = 0;
    memory.circuitOpenedAt = null;
    return;
  }

  try {
    const redis = await getRedis();
    const keys = redisKeys();
    const spend = await redis.incrbyfloat(keys.spend, amount);
    // Expire spend key after ~2 days
    if (typeof spend === "number" && spend === amount) {
      await redis.expire(keys.spend, 60 * 60 * 48);
    }
    await redis.set(keys.failures, 0);
    await redis.del(keys.circuit);
  } catch (err) {
    console.error(
      "[costGuard] recordAiSpend failed",
      err instanceof Error ? err.message : err
    );
    ensureMemoryDay();
    memory.spentUsd += amount;
  }
}

/** Record an OpenAI failure; opens circuit after N consecutive failures. */
export async function recordAiFailure(): Promise<void> {
  const threshold = maxFailures();

  if (!hasUpstashEnv()) {
    memory.consecutiveFailures += 1;
    if (memory.consecutiveFailures >= threshold) {
      memory.circuitOpenedAt = Date.now();
    }
    return;
  }

  try {
    const redis = await getRedis();
    const keys = redisKeys();
    const failures = await redis.incr(keys.failures);
    if (failures >= threshold) {
      await redis.set(keys.circuit, Date.now(), { px: circuitCooldownMs() });
    }
  } catch (err) {
    console.error(
      "[costGuard] recordAiFailure failed",
      err instanceof Error ? err.message : err
    );
    memory.consecutiveFailures += 1;
    if (memory.consecutiveFailures >= threshold) {
      memory.circuitOpenedAt = Date.now();
    }
  }
}

/** Test helpers */
export function resetCostGuardForTests() {
  memory.dayKey = utcDayKey();
  memory.spentUsd = 0;
  memory.consecutiveFailures = 0;
  memory.circuitOpenedAt = null;
}

export function setMemorySpendForTests(usd: number) {
  ensureMemoryDay();
  memory.spentUsd = usd;
}

export function getMemorySpendForTests(): number {
  ensureMemoryDay();
  return memory.spentUsd;
}
