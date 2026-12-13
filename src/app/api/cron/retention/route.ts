import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client.server";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";
import { createLogger } from "@/lib/observability/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("cron.retention");

function authorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Nightly data-hygiene sweep (R-17 / R-18).
 * Auth: Authorization: Bearer $CRON_SECRET
 * Method: GET (crontab del VPS Hostinger o scheduler equivalente).
 *
 * Deletes / releases only ephemeral operational data. Never touches
 * orders, payments, catalog, or inventory on_hand.
 */
async function run(request: Request): Promise<NextResponse> {
  const env = getServerEnv();
  const secret = process.env.CRON_SECRET?.trim();

  if (!secret) {
    return NextResponse.json(
      { status: "disabled", reason: "CRON_SECRET is not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  if (!authorized(request, secret)) {
    log.warn("cron_unauthorized", { route: "retention" });
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!hasDatabaseEnv()) {
    return NextResponse.json(
      { status: "skipped", reason: "DATABASE_URL not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data, error } = await getDb().rpc("run_data_hygiene", {
    p_chat_retention_days: env.chatRetentionDays,
    p_ai_telemetry_retention_days: env.aiTelemetryRetentionDays,
    p_audit_retention_days: env.auditLogRetentionDays,
  });

  if (error) {
    log.error("cron_retention_failed", { message: error.message });
    return NextResponse.json(
      { status: "error", reason: "hygiene failed" },
      { status: 500 }
    );
  }

  let cartsMarked = 0;
  let cartsPurged = 0;
  try {
    const marked = await getDb().rpc("mark_stale_cart_snapshots", {
      p_idle_hours: env.cartAbandonedAfterHours,
    });
    if (!marked.error) cartsMarked = Number(marked.data ?? 0);
    const purged = await getDb().rpc("purge_expired_cart_snapshots", {
      p_retention_days: env.cartRetentionDays,
    });
    if (!purged.error) cartsPurged = Number(purged.data ?? 0);
  } catch (cartErr) {
    log.warn("cron_cart_hygiene_soft_fail", {
      message: cartErr instanceof Error ? cartErr.message : "unknown",
    });
  }

  const summary = (data ?? {}) as Record<string, unknown>;
  log.info("cron_retention_ok", {
    chatRetentionDays: env.chatRetentionDays,
    aiTelemetryRetentionDays: env.aiTelemetryRetentionDays,
    auditLogRetentionDays: env.auditLogRetentionDays,
    cartRetentionDays: env.cartRetentionDays,
    cartsMarked,
    cartsPurged,
    ...summary,
  });

  return NextResponse.json(
    {
      status: "ok",
      chatRetentionDays: env.chatRetentionDays,
      aiTelemetryRetentionDays: env.aiTelemetryRetentionDays,
      auditLogRetentionDays: env.auditLogRetentionDays,
      cartRetentionDays: env.cartRetentionDays,
      cartsMarked,
      cartsPurged,
      result: summary,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(request: Request) {
  return run(request);
}
