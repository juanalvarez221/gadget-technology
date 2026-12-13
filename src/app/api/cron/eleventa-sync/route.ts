import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { createLogger } from "@/lib/observability/logger";
import { syncEleventaFromCsvText } from "@/modules/inventory/EleventaSync.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("cron.eleventa-sync");

function authorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Sync Eleventa catalog into Gadget.
 * Auth: Authorization: Bearer $CRON_SECRET
 * Body: raw CSV/TSV text, or { csv: "..." }
 * Env fallback: ELEVENTA_SYNC_CSV_PATH (server filesystem path) not used here. * prefer POST body from the agent that exports Eleventa.
 */
async function run(request: Request): Promise<NextResponse> {
  const secret = process.env.CRON_SECRET?.trim();
  if (!secret) {
    return NextResponse.json(
      { status: "disabled", reason: "CRON_SECRET is not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }
  if (!authorized(request, secret)) {
    log.warn("cron_unauthorized", { route: "eleventa-sync" });
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  if (!hasDatabaseEnv()) {
    return NextResponse.json(
      { status: "skipped", reason: "DATABASE_URL not configured" },
      { status: 503 }
    );
  }

  let text = "";
  const contentType = request.headers.get("content-type") ?? "";
  try {
    if (contentType.includes("application/json")) {
      const body = (await request.json()) as { csv?: string; text?: string };
      text = body.csv ?? body.text ?? "";
    } else {
      text = await request.text();
    }
  } catch {
    return NextResponse.json({ error: "body_invalid" }, { status: 400 });
  }

  if (!text.trim()) {
    return NextResponse.json(
      { error: "empty_csv", message: "Enviá el export CSV/TSV de Eleventa en el body." },
      { status: 400 }
    );
  }

  try {
    const result = await syncEleventaFromCsvText(text);
    log.info("eleventa_sync_ok", {
      total: result.total,
      updated: result.updated,
      createdDrafts: result.createdDrafts,
      matchedPending: result.matchedPending,
    });
    return NextResponse.json({ status: "ok", ...result });
  } catch (error) {
    log.error("eleventa_sync_failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.json(
      {
        status: "error",
        reason: error instanceof Error ? error.message : "sync failed",
      },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  return run(request);
}
