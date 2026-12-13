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
  if (raw === "postgres" || raw === "database") {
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

function readNonNegativeInt(name: string, fallback: number): number {
  const raw = read(name);
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n >= 0 ? Math.floor(n) : fallback;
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
    groqApiKey: read("GROQ_API_KEY"),
    groqModel: read("GROQ_MODEL") ?? "openai/gpt-oss-20b",
    groqMaxTokens: readPositiveInt("GROQ_MAX_TOKENS", 800),
    groqTimeoutMs: readPositiveInt("GROQ_TIMEOUT_MS", 20_000),
    geminiApiKey: read("GEMINI_API_KEY"),
    geminiModel: read("GEMINI_MODEL") ?? "gemini-2.5-flash",
    geminiMaxTokens: readPositiveInt("GEMINI_MAX_TOKENS", 800),
    geminiTimeoutMs: readPositiveInt("GEMINI_TIMEOUT_MS", 20_000),
    aiLlmProvider: (read("AI_LLM_PROVIDER") ?? "auto").toLowerCase(),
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
    /** Días sin actividad (last_message_at) antes de borrar el chat. Default 14. */
    chatRetentionDays: readPositiveInt("CHAT_RETENTION_DAYS", 14),
    /**
     * Horas sin actividad antes de que el visitante vea un chat limpio
     * (no restaura el hilo; el siguiente mensaje abre sesión nueva).
     * 0 = no expirar por idle (solo retención cron). Default 6.
     */
    chatUserIdleHours: readNonNegativeInt("CHAT_USER_IDLE_HOURS", 6),
    /** auto = guarda carritos si hay DB | off = desactivado */
    cartSnapshots: (read("CART_SNAPSHOTS") ?? "auto").toLowerCase(),
    /** Días sin actividad antes de borrar snapshots de carrito. */
    cartRetentionDays: readPositiveInt("CART_RETENTION_DAYS", 30),
    /** Horas sin actividad para marcar un carrito como abandonado (ops). */
    cartAbandonedAfterHours: readPositiveInt("CART_ABANDONED_AFTER_HOURS", 2),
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
    wompiPublicKey:
      read("NEXT_PUBLIC_WOMPI_PUBLIC_KEY") ?? read("WOMPI_PUBLIC_KEY"),
    /** Server-only. Never expose as NEXT_PUBLIC_*. */
    wompiPrivateKey: read("WOMPI_PRIVATE_KEY"),
    wompiIntegritySecret: read("WOMPI_INTEGRITY_SECRET"),
    wompiEventsSecret: read("WOMPI_EVENTS_SECRET"),
    inventoryReservationMinutes: readPositiveInt(
      "INVENTORY_RESERVATION_MINUTES",
      30
    ),
    inventoryMode: (() => {
      const raw = (read("INVENTORY_MODE") ?? "local").toLowerCase();
      return raw === "eleventa" ? ("eleventa" as const) : ("local" as const);
    })(),
    publicSiteUrl: read("NEXT_PUBLIC_SITE_URL"),
    emailsEnabled: (() => {
      const raw = read("EMAILS_ENABLED");
      if (!raw) return false;
      const v = raw.toLowerCase();
      return v === "1" || v === "true" || v === "on" || v === "yes";
    })(),
    /** Gmail/SMTP: smtp.gmail.com + app password. */
    smtpHost: read("SMTP_HOST"),
    smtpPort: readPositiveInt("SMTP_PORT", 465),
    smtpUser: read("SMTP_USER"),
    smtpPass: read("SMTP_PASS"),
    smtpSecure: (() => {
      const raw = read("SMTP_SECURE");
      if (!raw) return true;
      const v = raw.toLowerCase();
      return v === "1" || v === "true" || v === "on" || v === "yes";
    })(),
    emailFrom: read("EMAIL_FROM"),
    emailReplyTo: read("EMAIL_REPLY_TO"),
    /** Ops inbox for “pedir al proveedor”. Falls back to EMAIL_REPLY_TO. */
    opsNotifyEmail: read("OPS_NOTIFY_EMAIL"),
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

/**
 * Public key + integrity secret sign the checkout. Events secret verifies the
 * webhook that actually marks the order as paid. In production both are
 * required: a link without a webhook is a cobro ciego.
 */
export function hasWompiCheckoutCredentials(): boolean {
  const env = getServerEnv();
  if (!env.wompiPublicKey || !env.wompiIntegritySecret) return false;
  if (process.env.NODE_ENV === "production" && !env.wompiEventsSecret) {
    return false;
  }
  return true;
}

/**
 * Wompi en el checkout: pausado por defecto.
 * Se reactiva con `WOMPI_CHECKOUT_ENABLED=1` y claves completas. El webhook
 * sigue activo aparte para cerrar pagos que ya estaban en curso.
 */
export function isWompiCheckoutEnabled(): boolean {
  const raw = process.env.WOMPI_CHECKOUT_ENABLED?.trim().toLowerCase();
  const switchedOn = raw === "1" || raw === "true" || raw === "yes" || raw === "on";
  return switchedOn && hasWompiCheckoutCredentials();
}

/** Horas que una transferencia mantiene el stock apartado mientras llega el comprobante. */
export function manualPaymentReservationMinutes(): number {
  const raw = Number(process.env.MANUAL_PAYMENT_RESERVATION_HOURS);
  const hours = Number.isFinite(raw) && raw >= 1 && raw <= 168 ? raw : 48;
  return Math.round(hours * 60);
}

export function requireDatabaseUrl(): string {
  const url = getServerEnv().databaseUrl;
  if (!url) {
    throw new Error("Missing DATABASE_URL for Postgres");
  }
  return url;
}
