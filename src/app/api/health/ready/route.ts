import { NextResponse } from "next/server";
import { getCatalogRepository } from "@/lib/catalog";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";
import { createLogger } from "@/lib/observability/logger";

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
 * Readiness probe: reports whether this instance can serve real traffic.
 *
 * The catalog is the only hard requirement — the storefront cannot render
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
    status: env.openaiApiKey && env.aiEnabled !== "off" ? "ok" : "degraded",
    detail:
      env.aiEnabled === "off"
        ? "AI_ENABLED=off: local engine only"
        : env.openaiApiKey
          ? `configured (${env.aiEnabled || "auto"})`
          : "no key: deterministic engine answers every turn",
  });

  checks.push({
    name: "payments",
    status:
      env.paymentsProvider === "whatsapp"
        ? "ok"
        : env.wompiPublicKey && env.wompiIntegritySecret && env.wompiEventsSecret
          ? "ok"
          : "fail",
    detail:
      env.paymentsProvider === "whatsapp"
        ? "whatsapp provider: no card capture"
        : env.wompiPublicKey && env.wompiIntegritySecret && env.wompiEventsSecret
          ? `${env.paymentsProvider}: credentials present`
          : `${env.paymentsProvider}: missing Wompi credentials`,
  });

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
