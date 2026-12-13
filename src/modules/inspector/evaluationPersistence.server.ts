/**
 * Persistencia best-effort de weak turns y gaps de conocimiento.
 * Nunca debe tumbar el chat: un fallo de I/O se loguea y se ignora.
 */
import "server-only";
import { appendFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { dbExecute, dbQuery } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import {
  classifyWeakTurn,
  type WeakTurnClassification,
  type WeakTurnInput,
} from "@/modules/inspector/evaluation";

const JSONL_REL = path.join("data", "inspector-weak-turns.jsonl");

export interface PersistWeakTurnInput extends WeakTurnInput {
  sessionHash?: string;
}

function snippet(text: string, max = 240): string {
  return text.replace(/\s+/g, " ").trim().slice(0, max);
}

async function appendJsonl(row: Record<string, unknown>): Promise<void> {
  const dir = path.join(process.cwd(), "data");
  await mkdir(dir, { recursive: true });
  await appendFile(
    path.join(process.cwd(), JSONL_REL),
    `${JSON.stringify(row)}\n`,
    "utf8"
  );
}

async function insertWeakTurnRow(
  input: PersistWeakTurnInput,
  classified: WeakTurnClassification
): Promise<void> {
  if (!hasDatabaseEnv()) return;
  await dbExecute(
    `INSERT INTO public.inspector_weak_turns
      (session_hash, intent, source, failure_kind, weak_turn_streak,
       user_snippet, reply_snippet, product_slugs, dropped_slugs, meta)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)`,
    [
      input.sessionHash ?? null,
      input.intent ?? null,
      input.source ?? null,
      classified.kind,
      input.weakTurnStreak,
      snippet(input.userText),
      snippet(input.replyContent),
      input.productIds ?? [],
      input.droppedSlugs ?? [],
      JSON.stringify({
        reason: classified.reason,
        topicKey: classified.topicKey,
        unsellableSlugs: input.unsellableSlugs ?? [],
        discoveryPhase: input.discoveryPhase ?? null,
        allowProducts: input.allowProducts ?? null,
      }),
    ]
  );
}

async function upsertKnowledgeGap(
  classified: WeakTurnClassification,
  userText: string
): Promise<void> {
  if (!hasDatabaseEnv() || !classified.needsContext) return;
  await dbExecute(
    `INSERT INTO public.inspector_knowledge_gaps
       (topic_key, hit_count, status, last_user_snippet)
     VALUES ($1, 1, 'needs_context', $2)
     ON CONFLICT (topic_key) DO UPDATE SET
       hit_count = public.inspector_knowledge_gaps.hit_count + 1,
       status = CASE
         WHEN public.inspector_knowledge_gaps.status = 'fed' THEN 'needs_context'
         ELSE public.inspector_knowledge_gaps.status
       END,
       last_user_snippet = EXCLUDED.last_user_snippet,
       updated_at = now()`,
    [classified.topicKey, snippet(userText)]
  );
}

function learningEnabled(): boolean {
  if (process.env.VITEST) return false;
  const raw = process.env.INSPECTOR_LEARNING?.trim().toLowerCase();
  if (raw === "0" || raw === "false" || raw === "off" || raw === "no") return false;
  return true;
}

/** Loguea un turno débil / alucinación. No lanza. */
export async function persistWeakTurn(input: PersistWeakTurnInput): Promise<void> {
  if (!learningEnabled()) return;
  if (
    input.weakTurnStreak <= 0 &&
    !(input.droppedSlugs?.length) &&
    !input.isCorrection
  ) {
    return;
  }

  const classified = classifyWeakTurn(input);
  const row = {
    at: new Date().toISOString(),
    sessionHash: input.sessionHash ?? null,
    intent: input.intent ?? null,
    source: input.source ?? null,
    weakTurnStreak: input.weakTurnStreak,
    kind: classified.kind,
    topicKey: classified.topicKey,
    needsContext: classified.needsContext,
    userSnippet: snippet(input.userText),
    droppedSlugs: input.droppedSlugs ?? [],
  };

  try {
    await appendJsonl(row);
  } catch (err) {
    console.error(
      "[inspector.learn] jsonl",
      err instanceof Error ? err.message : err
    );
  }

  try {
    await insertWeakTurnRow(input, classified);
    await upsertKnowledgeGap(classified, input.userText);
  } catch (err) {
    console.error(
      "[inspector.learn] postgres",
      err instanceof Error ? err.message : err
    );
  }
}

export interface WeakTurnEvalRow {
  failure_kind: string;
  topic_key: string | null;
  hit_count: number;
  sample: string | null;
}

export async function loadWeakTurnsForEval(days = 7): Promise<WeakTurnEvalRow[]> {
  if (hasDatabaseEnv()) {
    return dbQuery<WeakTurnEvalRow>(
      `SELECT failure_kind,
              COALESCE(meta->>'topicKey', 'general') AS topic_key,
              COUNT(*)::int AS hit_count,
              MIN(user_snippet) AS sample
         FROM public.inspector_weak_turns
        WHERE created_at >= now() - ($1::int * interval '1 day')
        GROUP BY 1, 2
        ORDER BY hit_count DESC
        LIMIT 80`,
      [days]
    );
  }
  return [];
}

export async function loadOpenKnowledgeGaps(): Promise<
  Array<{ topic_key: string; hit_count: number; last_user_snippet: string | null }>
> {
  if (!hasDatabaseEnv()) return [];
  return dbQuery(
    `SELECT topic_key, hit_count, last_user_snippet
       FROM public.inspector_knowledge_gaps
      WHERE status = 'needs_context'
      ORDER BY hit_count DESC, updated_at DESC
      LIMIT 40`
  );
}
