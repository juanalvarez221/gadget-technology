/**
 * Structured JSON logger with redaction (Phase 11).
 *
 * Everything that reaches stdout in production must be machine-parseable and
 * free of secrets and PII: no auth tokens, service keys, Wompi signatures,
 * payment payloads, customer contact data or full chat transcripts.
 *
 * Redaction is key-based first (a field named `authorization` is dropped no
 * matter what it holds) and value-based second (an API-key-shaped string is
 * dropped even when the field name looks innocent).
 */

export type LogLevel = "debug" | "info" | "warn" | "error";

export const REDACTED = "[redacted]";

const LEVEL_ORDER: Record<LogLevel, number> = {
  debug: 10,
  info: 20,
  warn: 30,
  error: 40,
};

/** Field names whose value never gets logged. */
const SENSITIVE_KEY = new RegExp(
  [
    "authorization",
    "cookie",
    "session",
    "token",
    "secret",
    "password",
    "passwd",
    "api[_-]?key",
    "service[_-]?role",
    "signature",
    "checksum",
    "credential",
    "email",
    "correo",
    "phone",
    "telefono",
    "celular",
    "whatsapp",
    "address",
    "direccion",
    "document",
    "cedula",
    "card",
    "pan",
    "cvv",
    "cvc",
    "transcript",
    "prompt",
    "messages",
  ].join("|"),
  "i"
);

/** Value shapes that are secrets regardless of the field name. */
const SENSITIVE_VALUE: RegExp[] = [
  /\bsk-[A-Za-z0-9_-]{12,}/, // OpenAI-style keys
  /\bgsk_[A-Za-z0-9]{20,}/, // Groq keys
  /\bAQ\.[A-Za-z0-9_-]{20,}/, // Google Gemini auth keys
  /\bAIza[A-Za-z0-9_-]{20,}/, // Google API keys (legacy)
  /\bey[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/, // JWT
  /\b(prv|pub)_(test|prod)_[A-Za-z0-9]{8,}/, // Wompi keys
  /\b[\w.+-]+@[\w-]+\.[\w.-]+\b/, // email
  /\b\d{13,19}\b/, // card-like PAN
];

const MAX_STRING_LENGTH = 300;
const MAX_DEPTH = 4;

function redactString(value: string): string {
  if (SENSITIVE_VALUE.some((pattern) => pattern.test(value))) return REDACTED;
  if (value.length > MAX_STRING_LENGTH) {
    return `${value.slice(0, MAX_STRING_LENGTH)}…[truncated]`;
  }
  return value;
}

export function redact(value: unknown, depth = 0): unknown {
  if (value === null || value === undefined) return value;
  if (typeof value === "string") return redactString(value);
  if (typeof value === "number" || typeof value === "boolean") return value;
  if (typeof value === "bigint") return value.toString();
  if (value instanceof Date) return value.toISOString();
  if (value instanceof Error) {
    return { name: value.name, message: redactString(value.message) };
  }
  if (depth >= MAX_DEPTH) return "[depth-limit]";

  if (Array.isArray(value)) {
    return value.slice(0, 20).map((item) => redact(item, depth + 1));
  }

  if (typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, item] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY.test(key) ? REDACTED : redact(item, depth + 1);
    }
    return out;
  }

  return "[unloggable]";
}

function configuredLevel(): LogLevel {
  const raw = process.env.LOG_LEVEL?.trim().toLowerCase();
  if (raw === "debug" || raw === "info" || raw === "warn" || raw === "error") {
    return raw;
  }
  return process.env.NODE_ENV === "production" ? "info" : "debug";
}

export interface LogEntry {
  level: LogLevel;
  event: string;
  time: string;
  scope?: string;
  [key: string]: unknown;
}

export function buildLogEntry(
  level: LogLevel,
  event: string,
  fields: Record<string, unknown> = {},
  scope?: string,
  now: Date = new Date()
): LogEntry {
  const safeFields = redact(fields) as Record<string, unknown>;
  return {
    level,
    event,
    time: now.toISOString(),
    ...(scope ? { scope } : {}),
    ...safeFields,
  };
}

function emit(entry: LogEntry): void {
  const line = JSON.stringify(entry);
  if (entry.level === "error") {
    console.error(line);
  } else if (entry.level === "warn") {
    console.warn(line);
  } else {
    console.info(line);
  }
}

export interface Logger {
  debug(event: string, fields?: Record<string, unknown>): void;
  info(event: string, fields?: Record<string, unknown>): void;
  warn(event: string, fields?: Record<string, unknown>): void;
  error(event: string, fields?: Record<string, unknown>): void;
  child(scope: string): Logger;
}

export function createLogger(scope?: string): Logger {
  const write = (level: LogLevel, event: string, fields?: Record<string, unknown>) => {
    if (LEVEL_ORDER[level] < LEVEL_ORDER[configuredLevel()]) return;
    emit(buildLogEntry(level, event, fields, scope));
  };

  return {
    debug: (event, fields) => write("debug", event, fields),
    info: (event, fields) => write("info", event, fields),
    warn: (event, fields) => write("warn", event, fields),
    error: (event, fields) => write("error", event, fields),
    child: (childScope) => createLogger(scope ? `${scope}.${childScope}` : childScope),
  };
}

export const logger = createLogger();
