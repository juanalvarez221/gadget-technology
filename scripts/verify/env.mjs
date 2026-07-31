#!/usr/bin/env node
/**
 * Verifica el archivo `.env`: presencia, coherencia entre flags y
 * que ningún secreto de servidor se haya colado en un nombre NEXT_PUBLIC_*.
 * Nunca imprime valores, solo forma y presencia.
 */
import { createReport, describeSecret, present, read } from "./_lib.mjs";

const report = createReport("verify:env");

// --- Public site -----------------------------------------------------------
const siteUrl = read("NEXT_PUBLIC_SITE_URL");
if (!siteUrl) {
  report.warn(
    "NEXT_PUBLIC_SITE_URL",
    "unset — canonical URLs, sitemap and Wompi redirects fall back to localhost"
  );
} else {
  try {
    const parsed = new URL(siteUrl);
    if (parsed.protocol !== "https:" && parsed.hostname !== "localhost") {
      report.fail("NEXT_PUBLIC_SITE_URL", "must use https outside localhost");
    } else {
      report.ok("NEXT_PUBLIC_SITE_URL", parsed.origin);
    }
  } catch {
    report.fail("NEXT_PUBLIC_SITE_URL", "is not a valid URL");
  }
}

// --- Secret leakage --------------------------------------------------------
const SERVER_ONLY = [
  "SUPABASE_SERVICE_ROLE_KEY",
  "SUPABASE_DB_URL",
  "OPENAI_API_KEY",
  "WOMPI_INTEGRITY_SECRET",
  "WOMPI_EVENTS_SECRET",
  "UPSTASH_REDIS_REST_TOKEN",
  "CRON_SECRET",
];

let leaked = false;
for (const [name, value] of Object.entries(process.env)) {
  if (!name.startsWith("NEXT_PUBLIC_")) continue;
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw) continue;

  if (/^sk-/.test(raw) || /^prv_(test|prod)_/.test(raw)) {
    report.fail(name, "holds a private API key shape — never expose it publicly");
    leaked = true;
  }
  for (const secretName of SERVER_ONLY) {
    const secret = read(secretName);
    if (secret && secret === raw) {
      report.fail(name, `duplicates the server-only value of ${secretName}`);
      leaked = true;
    }
  }
}
if (!leaked) {
  report.ok("NEXT_PUBLIC_* hygiene", "no server secret exposed to the client");
}

// --- Catalog ---------------------------------------------------------------
const catalogProvider = (read("CATALOG_PROVIDER") ?? "seed").toLowerCase();
if (catalogProvider !== "seed" && catalogProvider !== "supabase") {
  report.fail("CATALOG_PROVIDER", `unknown value; expected seed|supabase`);
} else if (catalogProvider === "supabase") {
  if (present("NEXT_PUBLIC_SUPABASE_URL") && present("SUPABASE_SERVICE_ROLE_KEY")) {
    report.ok("CATALOG_PROVIDER", "supabase with credentials present");
  } else {
    report.fail(
      "CATALOG_PROVIDER",
      "supabase selected without NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY"
    );
  }
} else {
  report.ok("CATALOG_PROVIDER", "seed (default, no database required)");
}

// --- Supabase --------------------------------------------------------------
if (present("NEXT_PUBLIC_SUPABASE_URL")) {
  try {
    new URL(read("NEXT_PUBLIC_SUPABASE_URL"));
    report.ok("NEXT_PUBLIC_SUPABASE_URL", "valid URL");
  } catch {
    report.fail("NEXT_PUBLIC_SUPABASE_URL", "is not a valid URL");
  }
  if (!present("NEXT_PUBLIC_SUPABASE_ANON_KEY")) {
    report.fail("NEXT_PUBLIC_SUPABASE_ANON_KEY", "required for admin sign-in");
  } else {
    report.ok("NEXT_PUBLIC_SUPABASE_ANON_KEY", describeSecret("NEXT_PUBLIC_SUPABASE_ANON_KEY"));
  }
  if (!present("SUPABASE_SERVICE_ROLE_KEY")) {
    report.warn(
      "SUPABASE_SERVICE_ROLE_KEY",
      "absent — role lookups fail closed and the dashboard denies everyone"
    );
  } else {
    report.ok("SUPABASE_SERVICE_ROLE_KEY", describeSecret("SUPABASE_SERVICE_ROLE_KEY"));
  }
} else {
  report.warn("Supabase", "not configured — seed-only deployment, no admin surface");
}

// --- Payments --------------------------------------------------------------
const paymentsProvider = (read("PAYMENTS_PROVIDER") ?? "whatsapp").toLowerCase();
if (!["whatsapp", "wompi", "hybrid"].includes(paymentsProvider)) {
  report.fail("PAYMENTS_PROVIDER", "expected whatsapp|wompi|hybrid");
} else if (paymentsProvider === "whatsapp") {
  report.ok("PAYMENTS_PROVIDER", "whatsapp (safe default, no card capture)");
} else {
  const missing = [
    "NEXT_PUBLIC_WOMPI_PUBLIC_KEY",
    "WOMPI_INTEGRITY_SECRET",
    "WOMPI_EVENTS_SECRET",
  ].filter((name) => !present(name));
  if (missing.length > 0) {
    report.fail(
      "PAYMENTS_PROVIDER",
      `${paymentsProvider} needs ${missing.join(", ")}`
    );
  } else {
    report.ok("PAYMENTS_PROVIDER", `${paymentsProvider} with all credentials present`);
  }
}

// --- AI --------------------------------------------------------------------
if (present("OPENAI_API_KEY")) {
  report.ok("OPENAI_API_KEY", describeSecret("OPENAI_API_KEY"));
} else {
  report.warn("OPENAI_API_KEY", "absent — the deterministic engine answers every turn");
}

const budget = Number(read("AI_DAILY_BUDGET_USD") ?? "5");
if (!Number.isFinite(budget) || budget <= 0) {
  report.fail("AI_DAILY_BUDGET_USD", "must be a positive number");
} else if (budget > 50) {
  report.warn("AI_DAILY_BUDGET_USD", `${budget} USD/day is a high ceiling`);
} else {
  report.ok("AI_DAILY_BUDGET_USD", `${budget} USD/day`);
}

// --- Abuse control ---------------------------------------------------------
const hasUpstash =
  present("UPSTASH_REDIS_REST_URL") && present("UPSTASH_REDIS_REST_TOKEN");
if (hasUpstash) {
  report.ok("Upstash Redis", "configured — rate limits shared across instances");
} else if (present("UPSTASH_REDIS_REST_URL") || present("UPSTASH_REDIS_REST_TOKEN")) {
  report.fail("Upstash Redis", "URL and TOKEN must be set together");
} else {
  report.warn(
    "Upstash Redis",
    "absent — in-memory limiter only, brute force scales with instances (R-13)"
  );
}

for (const name of [
  "RATE_LIMIT_INSPECTOR_PER_MINUTE",
  "RATE_LIMIT_CHECKOUT_PER_MINUTE",
  "RATE_LIMIT_LOGIN_PER_MINUTE",
]) {
  const raw = read(name);
  if (!raw) continue;
  const n = Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    report.fail(name, "must be a positive integer");
  }
}

// --- Chat ------------------------------------------------------------------
const chatPersistence = (read("CHAT_PERSISTENCE") ?? "auto").toLowerCase();
if (!["auto", "off"].includes(chatPersistence)) {
  report.fail("CHAT_PERSISTENCE", "expected auto|off");
} else {
  report.ok("CHAT_PERSISTENCE", chatPersistence);
}

if (present("CRON_SECRET")) {
  report.ok("CRON_SECRET", describeSecret("CRON_SECRET"));
} else {
  report.warn(
    "CRON_SECRET",
    "absent — /api/cron/retention refuses to run, chat data outlives CHAT_RETENTION_DAYS (R-17)"
  );
}

report.finish();
