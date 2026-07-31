import "server-only";

export type CatalogProvider = "seed" | "postgres";

/** Rollout flag (ADR-001). `whatsapp` is the safe default. */
export type PaymentsProvider = "whatsapp" | "wompi" | "hybrid";

function read(name: string): string | undefined {
  const value = process.env[name];
  if (value === undefined || value.trim() === "") return undefined;
  return value.trim();
}

export function getCatalogProvider(): CatalogProvider {
  const raw = (read("CATALOG_PROVIDER") ?? "seed").toLowerCase();
  if (raw === "postgres" || raw === "database" || raw === "supabase") {
    return "postgres";
  }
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
    databaseUrl: read("DATABASE_URL"),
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
    rateLimitLoginPerMinute: readPositiveInt("RATE_LIMIT_LOGIN_PER_MINUTE", 5),
    authLockoutMaxFailures: readPositiveInt("AUTH_LOCKOUT_MAX_FAILURES", 5),
    authLockoutWindowMinutes: readPositiveInt("AUTH_LOCKOUT_WINDOW_MINUTES", 15),
    authLockoutBaseMinutes: readPositiveInt("AUTH_LOCKOUT_BASE_MINUTES", 15),
    authLockoutMaxMinutes: readPositiveInt("AUTH_LOCKOUT_MAX_MINUTES", 720),
    chatPersistence: (read("CHAT_PERSISTENCE") ?? "auto").toLowerCase(),
    chatMemoryTurns: readPositiveInt("CHAT_MEMORY_TURNS", 8),
    chatRetentionDays: readPositiveInt("CHAT_RETENTION_DAYS", 90),
    aiTelemetryRetentionDays: readPositiveInt(
      "AI_TELEMETRY_RETENTION_DAYS",
      180
    ),
    auditLogRetentionDays: readPositiveInt("AUDIT_LOG_RETENTION_DAYS", 730),
    analyticsRetentionDays: readPositiveInt("ANALYTICS_RETENTION_DAYS", 90),
    analyticsEtlLookbackHours: readPositiveInt(
      "ANALYTICS_ETL_LOOKBACK_HOURS",
      48
    ),
    wompiPublicKey: read("NEXT_PUBLIC_WOMPI_PUBLIC_KEY"),
    wompiIntegritySecret: read("WOMPI_INTEGRITY_SECRET"),
    wompiEventsSecret: read("WOMPI_EVENTS_SECRET"),
    inventoryReservationMinutes: readPositiveInt(
      "INVENTORY_RESERVATION_MINUTES",
      30
    ),
    publicSiteUrl: read("NEXT_PUBLIC_SITE_URL"),
    emailsEnabled: (() => {
      const raw = read("EMAILS_ENABLED");
      if (!raw) return false;
      const v = raw.toLowerCase();
      return v === "1" || v === "true" || v === "on" || v === "yes";
    })(),
    resendApiKey: read("RESEND_API_KEY"),
    emailFrom: read("EMAIL_FROM"),
    emailReplyTo: read("EMAIL_REPLY_TO"),
    aiEnabled: (read("AI_ENABLED") ?? "auto").toLowerCase(),
    aiRequireSameOrigin: (() => {
      const raw = read("AI_REQUIRE_SAME_ORIGIN");
      if (!raw) return process.env.NODE_ENV === "production";
      const v = raw.toLowerCase();
      return v === "1" || v === "true" || v === "on" || v === "yes";
    })(),
    whatsappE164: read("WHATSAPP_E164") ?? read("NEXT_PUBLIC_WHATSAPP_E164"),
  };
}

/** True when DATABASE_URL is configured. */
export function hasDatabaseEnv(): boolean {
  return Boolean(getServerEnv().databaseUrl);
}

export function requireDatabaseUrl(): string {
  const url = getServerEnv().databaseUrl;
  if (!url) {
    throw new Error("Missing DATABASE_URL for Postgres");
  }
  return url;
}
