import "server-only";
import { dbQuery, dbQueryOne } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { inferClientPersona } from "@/modules/inspector/persona";
import {
  getChatRetentionDays,
  isChatPersistenceEnabled,
} from "@/modules/inspector/chatPersistence.server";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

const MAX_LIST = 80;
const MAX_TRANSCRIPT = 200;

export function isChatSessionId(value: string): boolean {
  return UUID_RE.test(value);
}

export interface OpsConversationListItem {
  id: string;
  createdAt: string;
  lastMessageAt: string | null;
  linkedToAccount: boolean;
  messageCount: number;
  firstUserMessage: string | null;
  lastUserMessage: string | null;
  recommendedSlugs: string[];
}

export interface OpsConversationMessage {
  id: string;
  role: "user" | "advisor";
  content: string;
  productSlugs: string[];
  source: string | null;
  createdAt: string;
}

export interface OpsConversationDetail {
  id: string;
  createdAt: string;
  lastMessageAt: string | null;
  linkedToAccount: boolean;
  messageCount: number;
  retentionDays: number;
  visitorLabel: string;
  occupation: string | null;
  categorySlug: string | null;
  messages: OpsConversationMessage[];
  recommendedSlugs: string[];
  productNames: Record<string, string>;
}

function asIso(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  return value;
}

export async function listOpsConversations(
  limit = 40
): Promise<OpsConversationListItem[] | null> {
  if (!isChatPersistenceEnabled() || !hasDatabaseEnv()) return null;

  const capped = Math.min(Math.max(limit, 1), MAX_LIST);
  try {
    const rows = await dbQuery<{
      id: string;
      created_at: Date | string;
      last_message_at: Date | string | null;
      linked_to_account: boolean;
      message_count: number;
      first_user_message: string | null;
      last_user_message: string | null;
      recommended_slugs: string[] | null;
    }>(
      `SELECT
         s.id,
         s.created_at,
         s.last_message_at,
         (s.user_id IS NOT NULL) AS linked_to_account,
         COALESCE(mc.n, 0)::int AS message_count,
         first_user.content AS first_user_message,
         last_user.content AS last_user_message,
         rec.slugs AS recommended_slugs
       FROM public.chat_sessions s
       LEFT JOIN LATERAL (
         SELECT count(*)::int AS n
         FROM public.chat_messages m
         WHERE m.session_id = s.id
       ) mc ON true
       LEFT JOIN LATERAL (
         SELECT content
         FROM public.chat_messages
         WHERE session_id = s.id AND role = 'user'
         ORDER BY created_at ASC
         LIMIT 1
       ) first_user ON true
       LEFT JOIN LATERAL (
         SELECT content
         FROM public.chat_messages
         WHERE session_id = s.id AND role = 'user'
         ORDER BY created_at DESC
         LIMIT 1
       ) last_user ON true
       LEFT JOIN LATERAL (
         SELECT ARRAY(
           SELECT DISTINCT slug
           FROM public.chat_messages m
           CROSS JOIN LATERAL unnest(COALESCE(m.product_slugs, '{}'::text[])) AS slug
           WHERE m.session_id = s.id
             AND slug IS NOT NULL
             AND btrim(slug) <> ''
           LIMIT 12
         ) AS slugs
       ) rec ON true
       ORDER BY COALESCE(s.last_message_at, s.created_at) DESC
       LIMIT $1`,
      [capped]
    );

    return rows.map((row) => ({
      id: row.id,
      createdAt: asIso(row.created_at) ?? new Date().toISOString(),
      lastMessageAt: asIso(row.last_message_at),
      linkedToAccount: Boolean(row.linked_to_account),
      messageCount: Number(row.message_count) || 0,
      firstUserMessage: row.first_user_message,
      lastUserMessage: row.last_user_message,
      recommendedSlugs: Array.isArray(row.recommended_slugs)
        ? row.recommended_slugs.filter((s) => typeof s === "string").slice(0, 8)
        : [],
    }));
  } catch {
    return null;
  }
}

async function productNamesForSlugs(
  slugs: string[]
): Promise<Record<string, string>> {
  const unique = [...new Set(slugs.filter(Boolean))].slice(0, 24);
  if (unique.length === 0 || !hasDatabaseEnv()) return {};
  try {
    const rows = await dbQuery<{ slug: string; name: string }>(
      `SELECT slug, name FROM public.products WHERE slug = ANY($1::text[])`,
      [unique]
    );
    return Object.fromEntries(rows.map((r) => [r.slug, r.name]));
  } catch {
    return {};
  }
}

export async function getOpsConversationDetail(
  sessionId: string
): Promise<OpsConversationDetail | null> {
  if (!isChatPersistenceEnabled() || !hasDatabaseEnv()) return null;
  if (!isChatSessionId(sessionId)) return null;

  try {
    const session = await dbQueryOne<{
      id: string;
      created_at: Date | string;
      last_message_at: Date | string | null;
      user_id: string | null;
    }>(
      `SELECT id, created_at, last_message_at, user_id
       FROM public.chat_sessions
       WHERE id = $1`,
      [sessionId]
    );
    if (!session) return null;

    const rows = await dbQuery<{
      id: string;
      role: string;
      content: string;
      product_slugs: string[] | null;
      source: string | null;
      created_at: Date | string;
    }>(
      `SELECT id, role, content, product_slugs, source, created_at
       FROM public.chat_messages
       WHERE session_id = $1
         AND role IN ('user', 'advisor')
       ORDER BY created_at ASC
       LIMIT $2`,
      [sessionId, MAX_TRANSCRIPT]
    );

    const messages: OpsConversationMessage[] = rows
      .filter((row) => row.role === "user" || row.role === "advisor")
      .map((row) => ({
        id: row.id,
        role: row.role as "user" | "advisor",
        content: row.content,
        productSlugs: Array.isArray(row.product_slugs)
          ? row.product_slugs.filter((s) => typeof s === "string").slice(0, 8)
          : [],
        source: row.source,
        createdAt: asIso(row.created_at) ?? new Date().toISOString(),
      }));

    const recommendedSlugs = [
      ...new Set(messages.flatMap((m) => m.productSlugs)),
    ].slice(0, 12);
    const productNames = await productNamesForSlugs(recommendedSlugs);
    const persona = inferClientPersona(
      messages
        .filter((m) => m.role === "user")
        .map((m) => m.content)
        .join("\n")
    );

    return {
      id: session.id,
      createdAt: asIso(session.created_at) ?? new Date().toISOString(),
      lastMessageAt: asIso(session.last_message_at),
      linkedToAccount: session.user_id !== null,
      messageCount: messages.length,
      retentionDays: getChatRetentionDays(),
      visitorLabel: persona.displayName ?? "Visitante",
      occupation: persona.occupation,
      categorySlug: persona.categorySlug,
      messages,
      recommendedSlugs,
      productNames,
    };
  } catch {
    return null;
  }
}
