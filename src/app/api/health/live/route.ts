import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Liveness probe: answers 200 as long as the process can serve a request.
 * It must never touch the database, Redis or any paid provider — a dependency
 * outage should fail readiness, not restart the container.
 */
export async function GET() {
  return NextResponse.json(
    { status: "ok", uptimeSec: Math.round(process.uptime()) },
    { headers: { "Cache-Control": "no-store" } }
  );
}
