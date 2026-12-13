import "server-only";
import { z } from "zod";
import { getDb } from "@/lib/db/client.server";
import type { Json } from "@/lib/db/database.types";
import { hasDatabaseEnv } from "@/lib/env.server";
import { ANALYTICS_EVENT_KINDS } from "@/lib/analytics/kinds";
import { createLogger } from "@/lib/observability/logger";

const log = createLogger("analytics.ingest");

export type { AnalyticsEventKind } from "@/lib/analytics/kinds";
export { ANALYTICS_EVENT_KINDS } from "@/lib/analytics/kinds";

const AnalyticsPropsSchema = z
  .record(z.string().max(64), z.union([z.string().max(500), z.number(), z.boolean(), z.null()]))
  .refine((obj) => Object.keys(obj).length <= 20, {
    message: "too many prop keys",
  })
  .refine((obj) => JSON.stringify(obj).length <= 2_048, {
    message: "props too large",
  });

const AnalyticsEventSchema = z.object({
  kind: z.enum(ANALYTICS_EVENT_KINDS),
  session_key: z.string().trim().min(8).max(128),
  visitor_key: z.string().trim().min(8).max(128).optional(),
  product_slug: z.string().trim().min(1).max(200).optional(),
  product_id: z.string().uuid().optional(),
  path: z.string().trim().max(512).optional(),
  referrer_host: z.string().trim().max(253).optional(),
  dwell_ms: z.number().int().min(0).max(3_600_000).optional(),
  quantity: z.number().int().min(1).max(99).optional(),
  occurred_at: z.string().datetime({ offset: true }).optional(),
  props: AnalyticsPropsSchema.optional(),
});

export const AnalyticsBatchSchema = z.object({
  events: z.array(AnalyticsEventSchema).min(1).max(50),
});

export type AnalyticsBatchInput = z.infer<typeof AnalyticsBatchSchema>;

export type IngestOutcome =
  | { ok: true; inserted: number }
  | { ok: false; reason: "unavailable" | "invalid" };

/** Persists a validated batch via DEFINER RPC (service role only). */
export async function ingestAnalyticsBatch(
  input: AnalyticsBatchInput
): Promise<IngestOutcome> {
  if (!hasDatabaseEnv()) return { ok: false, reason: "unavailable" };

  try {
    const sb = getDb();
    const payload = input.events.map((event) => ({
      kind: event.kind,
      session_key: event.session_key,
      visitor_key: event.visitor_key ?? null,
      product_slug: event.product_slug ?? null,
      product_id: event.product_id ?? null,
      path: event.path ?? null,
      referrer_host: event.referrer_host ?? null,
      dwell_ms: event.dwell_ms ?? null,
      quantity: event.quantity ?? null,
      occurred_at: event.occurred_at ?? null,
      props: (event.props ?? {}) as Json,
    })) as Json;

    const { data, error } = await sb.rpc("ingest_analytics_events", {
      p_events: payload,
    });
    if (error) throw error;
    return { ok: true, inserted: typeof data === "number" ? data : 0 };
  } catch (error) {
    log.warn("ingest_failed", {
      reason: error instanceof Error ? error.message : "unknown",
    });
    return { ok: false, reason: "unavailable" };
  }
}
