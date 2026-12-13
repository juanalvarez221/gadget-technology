import { NextResponse } from "next/server";
import { checkAnalyticsRateLimit } from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginOrSameSiteBeacon,
} from "@/lib/security/requestGuard.server";
import {
  AnalyticsBatchSchema,
  ingestAnalyticsBatch,
} from "@/modules/analytics/AnalyticsIngest.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function clientIp(request: Request): string {
  const xf = request.headers.get("x-forwarded-for");
  if (xf) return xf.split(",")[0]?.trim() ?? "unknown";
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function referrerHost(request: Request): string | undefined {
  const raw = request.headers.get("referer") ?? request.headers.get("referrer");
  if (!raw) return undefined;
  try {
    return new URL(raw).host.slice(0, 253);
  } catch {
    return undefined;
  }
}

/**
 * Lightweight product/engagement ingest.
 * Opaque client tokens only. Own rate-limit bucket + origin + body cap.
 */
export async function POST(request: Request) {
  const origin = assertSameOriginOrSameSiteBeacon(request);
  if (!origin.ok) {
    return NextResponse.json(
      { error: "forbidden" },
      { status: origin.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const size = assertRequestBodyWithinLimit(request, BODY_LIMITS.analytics);
  if (!size.ok) {
    return NextResponse.json(
      { error: "too_large" },
      { status: size.status, headers: { "Cache-Control": "no-store" } }
    );
  }

  const rate = await checkAnalyticsRateLimit({ ip: clientIp(request) });
  if (!rate.success) {
    return NextResponse.json(
      { error: "rate_limited" },
      {
        status: 429,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": String(rate.retryAfterSec),
        },
      }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "invalid" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const parsed = AnalyticsBatchSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid" },
      { status: 400, headers: { "Cache-Control": "no-store" } }
    );
  }

  const host = referrerHost(request);
  const enriched = {
    events: parsed.data.events.map((event) => ({
      ...event,
      referrer_host: event.referrer_host ?? host,
    })),
  };

  const result = await ingestAnalyticsBatch(enriched);
  if (!result.ok) {
    return NextResponse.json(
      { error: result.reason },
      {
        status: result.reason === "unavailable" ? 503 : 400,
        headers: { "Cache-Control": "no-store" },
      }
    );
  }

  return NextResponse.json(
    { ok: true, inserted: result.inserted },
    { headers: { "Cache-Control": "no-store" } }
  );
}
