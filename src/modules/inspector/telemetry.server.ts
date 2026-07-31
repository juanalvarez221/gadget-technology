import "server-only";
import { dbExecute } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import type { HandoffReason } from "@/modules/inspector/handoffPolicy";

/** Best-effort: never throw to the chat path. */
export async function recordAiUsageEvent(input: {
  sessionId?: string | null;
  model?: string;
  promptTokens?: number;
  completionTokens?: number;
  estimatedCostUsd?: number;
  success: boolean;
  errorCode?: string;
}): Promise<void> {
  if (!hasDatabaseEnv()) return;
  try {
    await dbExecute(
      `INSERT INTO public.ai_usage_events
        (session_id, model, prompt_tokens, completion_tokens, estimated_cost_usd, success, error_code)
       VALUES ($1::uuid, $2, $3, $4, $5, $6, $7)`,
      [
        input.sessionId ?? null,
        input.model ?? null,
        input.promptTokens ?? null,
        input.completionTokens ?? null,
        input.estimatedCostUsd ?? null,
        input.success,
        input.errorCode ?? null,
      ]
    );
  } catch (err) {
    console.error(
      "[ai.telemetry]",
      err instanceof Error ? err.message : "usage write failed"
    );
  }
}

export async function recordCommercialHandoff(input: {
  sessionId?: string | null;
  channel?: string;
  reason: HandoffReason;
  label: string;
  userSnippet?: string;
  productSlugs?: string[];
}): Promise<void> {
  if (!hasDatabaseEnv()) return;
  try {
    const payload = {
      reason: input.reason,
      label: input.label,
      // Truncate / avoid full transcripts
      userSnippet: (input.userSnippet ?? "").slice(0, 240),
      productSlugs: (input.productSlugs ?? []).slice(0, 8),
      at: new Date().toISOString(),
    };
    await dbExecute(
      `INSERT INTO public.commercial_handoffs (session_id, channel, payload)
       VALUES ($1::uuid, $2, $3::jsonb)`,
      [
        input.sessionId ?? null,
        input.channel ?? "whatsapp",
        JSON.stringify(payload),
      ]
    );
  } catch (err) {
    console.error(
      "[ai.handoff]",
      err instanceof Error ? err.message : "handoff write failed"
    );
  }
}

export async function recordRecommendationEvent(input: {
  sessionId?: string | null;
  productSlugs: string[];
  reason?: string;
}): Promise<void> {
  if (!hasDatabaseEnv() || input.productSlugs.length === 0) return;
  try {
    await dbExecute(
      `INSERT INTO public.recommendation_events (session_id, product_slugs, reason)
       VALUES ($1::uuid, $2::text[], $3)`,
      [
        input.sessionId ?? null,
        input.productSlugs.slice(0, 8),
        input.reason ?? null,
      ]
    );
  } catch {
    // ignore
  }
}
