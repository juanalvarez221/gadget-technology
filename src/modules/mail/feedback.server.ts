import "server-only";
import { z } from "zod";
import { getDb } from "@/lib/db/client.server";
import { dbQueryOne } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";

export interface FeedbackView {
  token: string;
  orderReference: string;
  customerFirstName: string;
  alreadySubmitted: boolean;
  score: number | null;
}

const submitSchema = z.object({
  token: z.string().min(20).max(128),
  score: z.number().int().min(1).max(5),
  comment: z.string().trim().max(1000).optional(),
});

type FeedbackJoinRow = {
  token: string;
  score: number | null;
  submitted_at: string | null;
  reference: string;
  shipping_snapshot: unknown;
};

export async function getFeedbackByToken(
  token: string
): Promise<FeedbackView | null> {
  if (!hasDatabaseEnv()) return null;
  const row = await dbQueryOne<FeedbackJoinRow>(
    `SELECT f.token, f.score, f.submitted_at, o.reference, o.shipping_snapshot
     FROM public.order_feedback f
     JOIN public.orders o ON o.id = f.order_id
     WHERE f.token = $1
     LIMIT 1`,
    [token]
  );
  if (!row) return null;

  const snap = (row.shipping_snapshot ?? {}) as { firstName?: string };
  return {
    token: row.token,
    orderReference: row.reference,
    customerFirstName: snap.firstName?.trim() || "",
    alreadySubmitted: Boolean(row.submitted_at),
    score: row.score,
  };
}

export async function submitOrderFeedback(
  raw: unknown
): Promise<{ ok: true } | { ok: false; error: string }> {
  const parsed = submitSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Datos inválidos" };
  }
  if (!hasDatabaseEnv()) {
    return { ok: false, error: "No disponible" };
  }

  const sb = getDb();
  const { data: row } = await sb
    .from<{ id: string; submitted_at: string | null }>("order_feedback")
    .select("id, submitted_at")
    .eq("token", parsed.data.token)
    .maybeSingle();
  if (!row) return { ok: false, error: "Enlace inválido o vencido" };
  if (row.submitted_at) return { ok: true };

  const { error } = await sb
    .from("order_feedback")
    .update({
      score: parsed.data.score,
      comment: parsed.data.comment?.trim() || null,
      submitted_at: new Date().toISOString(),
    })
    .eq("id", row.id)
    .is("submitted_at", null);

  if (error) return { ok: false, error: "No pudimos guardar la respuesta" };
  return { ok: true };
}
