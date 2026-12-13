import { NextResponse } from "next/server";
import { getCatalogRepository } from "@/lib/catalog";
import { getManualPaymentPublicConfig } from "@/lib/commerce/manualPayment";
import { dbQuery } from "@/lib/db/pool.server";
import {
  getServerEnv,
  hasDatabaseEnv,
  isWompiCheckoutEnabled,
} from "@/lib/env.server";
import { createLogger } from "@/lib/observability/logger";
import {
  getOpsNotifyEmail,
  isTransactionalEmailConfigured,
} from "@/modules/mail/emailConfig.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("health.ready");

/** Never let a hung dependency hold the probe open. */
const CHECK_TIMEOUT_MS = 3000;

type CheckStatus = "ok" | "degraded" | "fail" | "skipped";

interface Check {
  name: string;
  status: CheckStatus;
  detail?: string;
}

async function withTimeout<T>(promise: Promise<T>, label: string): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(
      () => reject(new Error(`${label} timed out after ${CHECK_TIMEOUT_MS}ms`)),
      CHECK_TIMEOUT_MS
    );
  });
  try {
    return await Promise.race([promise, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function checkCatalog(provider: string): Promise<Check> {
  try {
    const products = await withTimeout(
      getCatalogRepository().listProducts(),
      "catalog"
    );
    if (products.length === 0) {
      return { name: "catalog", status: "fail", detail: `${provider}: empty` };
    }
    return {
      name: "catalog",
      status: "ok",
      detail: `${provider}: ${products.length} products`,
    };
  } catch (error) {
    return {
      name: "catalog",
      status: "fail",
      detail: error instanceof Error ? error.message : "unknown error",
    };
  }
}

/**
 * Correos de pedidos: SMTP listo, bandeja de la tienda definida y sin envíos
 * fallidos en las últimas 24 h. Nunca expone direcciones (endpoint público).
 */
async function checkMail(): Promise<Check> {
  const production = process.env.NODE_ENV === "production";
  if (!isTransactionalEmailConfigured()) {
    return {
      name: "mail",
      status: production ? "fail" : "degraded",
      detail: "EMAILS_ENABLED + SMTP_* sin configurar: no salen correos de pedidos",
    };
  }
  if (!getOpsNotifyEmail()) {
    return {
      name: "mail",
      status: "degraded",
      detail: "falta OPS_NOTIFY_EMAIL: la tienda no recibe avisos de pedidos nuevos",
    };
  }
  if (!hasDatabaseEnv()) {
    return { name: "mail", status: "ok", detail: "SMTP listo (sin outbox)" };
  }
  try {
    const [row] = await withTimeout(
      dbQuery<{ failed: number }>(
        "SELECT count(*)::int AS failed FROM email_outbox WHERE status = 'failed' AND created_at > now() - interval '24 hours'"
      ),
      "mail"
    );
    const failed = Number(row?.failed ?? 0);
    return failed > 0
      ? {
          name: "mail",
          status: "degraded",
          detail: `${failed} correo(s) fallido(s) en 24 h: revisar SMTP y email_outbox`,
        }
      : { name: "mail", status: "ok", detail: "SMTP listo · avisos a la tienda activos" };
  } catch (error) {
    return {
      name: "mail",
      status: "degraded",
      detail: error instanceof Error ? error.message : "outbox no disponible",
    };
  }
}

/**
 * Readiness probe: reports whether this instance can serve real traffic.
 *
 * The catalog is the only hard requirement. the storefront cannot render
 * without it. Redis and the AI provider are optional by design (in-memory
 * limiter and deterministic engine take over), so they report `degraded`
 * instead of failing the probe.
 */
export async function GET() {
  const env = getServerEnv();
  const checks: Check[] = [];

  checks.push(await checkCatalog(env.catalogProvider));

  checks.push({
    name: "database",
    status: hasDatabaseEnv() ? "ok" : "skipped",
    detail: hasDatabaseEnv()
      ? "DATABASE_URL configured"
      : "not configured; seed-only deployment",
  });

  checks.push({
    name: "rateLimitBackend",
    status:
      env.upstashRedisRestUrl && env.upstashRedisRestToken
        ? "ok"
        : process.env.NODE_ENV === "production"
          ? "degraded"
          : "degraded",
    detail:
      env.upstashRedisRestUrl && env.upstashRedisRestToken
        ? "upstash configured"
        : process.env.NODE_ENV === "production"
          ? "in-memory limiter in production: set UPSTASH_* for multi-instance safety"
          : "in-memory limiter: per-instance only",
  });

  checks.push({
    name: "aiProvider",
    status:
      (env.groqApiKey || env.openaiApiKey || env.geminiApiKey) &&
      env.aiEnabled !== "off"
        ? "ok"
        : "degraded",
    detail:
      env.aiEnabled === "off"
        ? "AI_ENABLED=off: local engine only"
        : env.groqApiKey || env.openaiApiKey || env.geminiApiKey
          ? `configured (${[
              env.groqApiKey ? "groq" : null,
              env.geminiApiKey ? "gemini" : null,
              env.openaiApiKey ? "openai" : null,
            ]
              .filter(Boolean)
              .join("→") || "none"}; mode=${env.aiLlmProvider || "auto"})`
          : "no key: deterministic engine answers every turn",
  });

  // Contraentrega (Valle de Aburrá) y transferencia; Wompi solo si se reactiva.
  const manual = getManualPaymentPublicConfig();
  const manualReady =
    manual.enabled &&
    !/^0+$/.test(manual.accountNumber) &&
    !/por definir/i.test(`${manual.bank} ${manual.holder}`);
  const wompiOn = isWompiCheckoutEnabled();
  checks.push({
    name: "payments",
    status: manualReady || wompiOn ? "ok" : "fail",
    detail: [
      "contraentrega Valle de Aburrá",
      manualReady
        ? "transferencia lista"
        : "transferencia SIN datos bancarios reales (NEXT_PUBLIC_MANUAL_PAYMENT_*)",
      wompiOn ? "Wompi activo" : "Wompi pausado",
    ].join(" · "),
  });

  checks.push(await checkMail());

  const ready = !checks.some((check) => check.status === "fail");

  if (!ready) {
    log.error("health_ready_fail", {
      failing: checks.filter((c) => c.status === "fail").map((c) => c.name),
    });
  }

  return NextResponse.json(
    { status: ready ? "ready" : "not_ready", checks },
    {
      status: ready ? 200 : 503,
      headers: { "Cache-Control": "no-store" },
    }
  );
}
