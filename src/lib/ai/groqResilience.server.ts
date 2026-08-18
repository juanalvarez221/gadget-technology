/**
 * Resiliencia Groq: reintentos con backoff + circuit breaker por tasa de error.
 * Ventana 5 min; si errorRate > 15% con muestra mínima, conmuta a motor local.
 */
import "server-only";

const WINDOW_MS = 5 * 60 * 1000;
const ERROR_RATE_THRESHOLD = 0.15;
const MIN_SAMPLES = 8;
const DEFAULT_ATTEMPTS = 3;
const BASE_DELAY_MS = 200;

interface Outcome {
  at: number;
  ok: boolean;
}

const memory = {
  outcomes: [] as Outcome[],
  circuitOpenedAt: null as number | null,
};

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function windowMs(): number {
  return readPositiveInt("GROQ_CIRCUIT_WINDOW_MS", WINDOW_MS);
}

function errorRateThreshold(): number {
  const raw = process.env.GROQ_CIRCUIT_ERROR_RATE?.trim();
  const n = raw ? Number(raw) : ERROR_RATE_THRESHOLD;
  return Number.isFinite(n) && n > 0 && n < 1 ? n : ERROR_RATE_THRESHOLD;
}

function minSamples(): number {
  return readPositiveInt("GROQ_CIRCUIT_MIN_SAMPLES", MIN_SAMPLES);
}

function baseDelayMs(): number {
  return readPositiveInt("GROQ_RETRY_BASE_MS", BASE_DELAY_MS);
}

function prune(now = Date.now()) {
  const cutoff = now - windowMs();
  memory.outcomes = memory.outcomes.filter((row) => row.at >= cutoff);
}

function stats(now = Date.now()): { total: number; fails: number; rate: number } {
  prune(now);
  const total = memory.outcomes.length;
  const fails = memory.outcomes.filter((row) => !row.ok).length;
  return { total, fails, rate: total === 0 ? 0 : fails / total };
}

export function groqCircuitSnapshot(): {
  open: boolean;
  total: number;
  fails: number;
  rate: number;
} {
  const open = isGroqCircuitOpen();
  const s = stats();
  return { open, ...s };
}

export function isGroqCircuitOpen(now = Date.now()): boolean {
  if (memory.circuitOpenedAt == null) return false;
  if (now - memory.circuitOpenedAt >= windowMs()) {
    memory.circuitOpenedAt = null;
    return false;
  }
  return true;
}

export function recordGroqOutcome(ok: boolean, now = Date.now()): void {
  prune(now);
  memory.outcomes.push({ at: now, ok });
  if (memory.outcomes.length > 400) {
    memory.outcomes = memory.outcomes.slice(-200);
  }

  const s = stats(now);
  if (
    s.total >= minSamples() &&
    s.rate > errorRateThreshold() &&
    memory.circuitOpenedAt == null
  ) {
    memory.circuitOpenedAt = now;
    console.warn(
      JSON.stringify({
        event: "inspector_groq_circuit_open",
        errorRate: Number(s.rate.toFixed(3)),
        fails: s.fails,
        total: s.total,
        windowMs: windowMs(),
        action: "local_motor",
      })
    );
  }

  if (ok && memory.circuitOpenedAt != null && now - memory.circuitOpenedAt >= windowMs()) {
    memory.circuitOpenedAt = null;
  }
}

export function isRetryableGroqError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  if (/\b401\b|\b403\b|invalid api key|api key/i.test(msg)) return false;
  if (/GROQ_CIRCUIT_OPEN/i.test(msg)) return false;
  return true;
}

function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("aborted"));
      return;
    }
    const timer = setTimeout(resolve, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("aborted"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

export async function retryWithExponentialBackoff<T>(
  fn: () => Promise<T>,
  options: {
    attempts?: number;
    signal?: AbortSignal;
    label?: string;
  } = {}
): Promise<T> {
  const attempts = options.attempts ?? DEFAULT_ATTEMPTS;
  let lastError: unknown;

  for (let i = 0; i < attempts; i += 1) {
    if (options.signal?.aborted) {
      throw lastError instanceof Error ? lastError : new Error("aborted");
    }
    try {
      return await fn();
    } catch (err) {
      lastError = err;
      const retryable = isRetryableGroqError(err);
      if (!retryable || i === attempts - 1) throw err;
      const delay = Math.min(2_000, baseDelayMs() * 2 ** i);
      console.warn(
        `[inspector] ${options.label ?? "groq"} retry ${i + 1}/${attempts - 1} in ${delay}ms`,
        err instanceof Error ? err.message : err
      );
      await sleep(delay, options.signal);
    }
  }

  throw lastError instanceof Error ? lastError : new Error("groq retries exhausted");
}

export function resetGroqResilienceForTests(): void {
  memory.outcomes = [];
  memory.circuitOpenedAt = null;
}
