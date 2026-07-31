import "server-only";

export type CatalogProvider = "seed" | "supabase";

/** Rollout flag (ADR-001). `whatsapp` is the safe default. */
export type PaymentsProvider = "whatsapp" | "wompi" | "hybrid";

function read(name: string): string | undefined {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") return undefined;
  return value.trim();
}

export function getCatalogProvider(): CatalogProvider {
  const raw = (read("CATALOG_PROVIDER") ?? "seed").toLowerCase();
  if (raw === "supabase") return "supabase";
  return "seed";
}

export function getPaymentsProvider(): PaymentsProvider {
  const raw = (read("PAYMENTS_PROVIDER") ?? "whatsapp").toLowerCase();
  if (raw === "wompi") return "wompi";
  if (raw === "hybrid") return "hybrid";
  return "whatsapp";
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = read(name);
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function readPositiveNumber(name: string, fallback: number): number {
  const raw = read(name);
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? n : fallback;
}

/** Server-only secrets. Never import from client components. */
export function getServerEnv() {
  return {
    catalogProvider: getCatalogProvider(),
    paymentsProvider: getPaymentsProvider(),
    openaiApiKey: read("OPENAI_API_KEY"),
    openaiModel: read("OPENAI_MODEL") ?? "gpt-4o-mini",
    openaiMaxTokens: readPositiveInt("OPENAI_MAX_TOKENS", 800),
    openaiTimeoutMs: readPositiveInt("OPENAI_TIMEOUT_MS", 20_000),
    upstashRedisRestUrl: read("UPSTASH_REDIS_REST_URL"),
    upstashRedisRestToken: read("UPSTASH_REDIS_REST_TOKEN"),
    aiDailyBudgetUsd: readPositiveNumber("AI_DAILY_BUDGET_USD", 5),
    aiCircuitBreakerFailures: readPositiveInt("AI_CIRCUIT_BREAKER_FAILURES", 5),
    rateLimitInspectorPerMinute: readPositiveInt(
      "RATE_LIMIT_INSPECTOR_PER_MINUTE",
      20
    ),
    rateLimitLoginPerMinute: readPositiveInt("RATE_LIMIT_LOGIN_PER_MINUTE", 10),
    supabaseUrl: read("NEXT_PUBLIC_SUPABASE_URL") ?? read("SUPABASE_URL"),
    supabaseAnonKey: read("NEXT_PUBLIC_SUPABASE_ANON_KEY"),
    supabaseServiceRoleKey: read("SUPABASE_SERVICE_ROLE_KEY"),
    supabaseDbUrl: read("SUPABASE_DB_URL"),
    chatPersistence: (read("CHAT_PERSISTENCE") ?? "auto").toLowerCase(),
    chatMemoryTurns: readPositiveInt("CHAT_MEMORY_TURNS", 8),
    chatRetentionDays: readPositiveInt("CHAT_RETENTION_DAYS", 90),
    aiTelemetryRetentionDays: readPositiveInt(
      "AI_TELEMETRY_RETENTION_DAYS",
      180
    ),
    auditLogRetentionDays: readPositiveInt("AUDIT_LOG_RETENTION_DAYS", 730),
    wompiPublicKey: read("NEXT_PUBLIC_WOMPI_PUBLIC_KEY"),
    wompiIntegritySecret: read("WOMPI_INTEGRITY_SECRET"),
    wompiEventsSecret: read("WOMPI_EVENTS_SECRET"),
    inventoryReservationMinutes: readPositiveInt(
      "INVENTORY_RESERVATION_MINUTES",
      30
    ),
    publicSiteUrl: read("NEXT_PUBLIC_SITE_URL"),
  };
}

/** True when the service-role client can be constructed. */
export function hasSupabaseAdminEnv(): boolean {
  const env = getServerEnv();
  return Boolean(env.supabaseUrl && env.supabaseServiceRoleKey);
}

/** True when the admin surface can authenticate against Supabase Auth. */
export function hasSupabaseAuthEnv(): boolean {
  const env = getServerEnv();
  return Boolean(env.supabaseUrl && env.supabaseAnonKey);
}

export function requireSupabaseAuthEnv() {
  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseAnonKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or NEXT_PUBLIC_SUPABASE_ANON_KEY for the auth client"
    );
  }
  return {
    url: env.supabaseUrl,
    anonKey: env.supabaseAnonKey,
  };
}

export function requireSupabaseAdminEnv() {
  const env = getServerEnv();
  if (!env.supabaseUrl || !env.supabaseServiceRoleKey) {
    throw new Error(
      "Missing SUPABASE_SERVICE_ROLE_KEY or NEXT_PUBLIC_SUPABASE_URL for admin client"
    );
  }
  return {
    url: env.supabaseUrl,
    serviceRoleKey: env.supabaseServiceRoleKey,
  };
}
