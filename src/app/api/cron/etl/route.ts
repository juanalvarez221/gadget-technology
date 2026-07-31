import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { getDb } from "@/lib/db/client.server";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";
import { createLogger } from "@/lib/observability/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("cron.etl");

function authorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Incremental analytics ETL: bronze events → daily gold tables.
 * Auth: Authorization: Bearer $CRON_SECRET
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
    log.warn("cron_unauthorized", { route: "etl" });
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!hasDatabaseEnv()) {
    return NextResponse.json(
      { status: "skipped", reason: "DATABASE_URL not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const sb = getDb();
  const { data, error } = await sb.rpc("run_analytics_etl", {
    p_lookback_hours: env.analyticsEtlLookbackHours,
  });

  if (error) {
    log.error("cron_etl_failed", { message: error.message });
    return NextResponse.json(
      { status: "error", reason: "etl failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }

  const { data: purged, error: purgeError } = await sb.rpc(
    "purge_expired_analytics_events",
    { p_retention_days: env.analyticsRetentionDays }
  );
  if (purgeError) {
    log.warn("cron_etl_purge_failed", { message: purgeError.message });
  }

  log.info("cron_etl_ok", {
    result: data,
    purgedEvents: purged ?? 0,
  });

  return NextResponse.json(
    {
      status: "ok",
      result: data,
      purgedEvents: purged ?? 0,
    },
    { headers: { "Cache-Control": "no-store" } }
  );
}

export async function GET(request: Request) {
  return run(request);
}
