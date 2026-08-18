import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { createLogger } from "@/lib/observability/logger";
import {
  loadOpenKnowledgeGaps,
  loadWeakTurnsForEval,
} from "@/modules/inspector/evaluationPersistence.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const log = createLogger("cron.inspector-eval");

function authorized(request: Request, secret: string): boolean {
  const header = request.headers.get("authorization") ?? "";
  const expected = `Bearer ${secret}`;
  const a = Buffer.from(header);
  const b = Buffer.from(expected);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}

/**
 * Weekly Inspector weak-turn report (prompt / RAG tuning).
 * Auth: Authorization: Bearer $CRON_SECRET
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
    log.warn("cron_unauthorized", { route: "inspector-eval" });
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  if (!hasDatabaseEnv()) {
    return NextResponse.json(
      { status: "skipped", reason: "DATABASE_URL not configured" },
      { status: 503, headers: { "Cache-Control": "no-store" } }
    );
  }

  const daysRaw = Number(new URL(request.url).searchParams.get("days") ?? "7");
  const days = Number.isFinite(daysRaw) && daysRaw > 0 ? Math.min(90, Math.floor(daysRaw)) : 7;

  try {
    const grouped = await loadWeakTurnsForEval(days);
    const gaps = await loadOpenKnowledgeGaps();
    const totalHits = grouped.reduce((sum, row) => sum + row.hit_count, 0);

    log.info("cron_inspector_eval_ok", {
      windowDays: days,
      groups: grouped.length,
      openGaps: gaps.length,
      totalHits,
    });

    return NextResponse.json(
      {
        status: "ok",
        windowDays: days,
        totalHits,
        byKind: grouped.map((row) => ({
          kind: row.failure_kind,
          topic: row.topic_key,
          hits: row.hit_count,
        })),
        needsContext: gaps.map((gap) => ({
          topic: gap.topic_key,
          hits: gap.hit_count,
        })),
      },
      { headers: { "Cache-Control": "no-store" } }
    );
  } catch (err) {
    log.error("cron_inspector_eval_failed", {
      message: err instanceof Error ? err.message : "unknown",
    });
    return NextResponse.json(
      { status: "error", reason: "inspector eval failed" },
      { status: 500, headers: { "Cache-Control": "no-store" } }
    );
  }
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}
