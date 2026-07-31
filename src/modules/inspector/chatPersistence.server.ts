import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { getDb } from "@/lib/db/client.server";
import { getServerEnv, hasDatabaseEnv } from "@/lib/env.server";
import type { InspectorChatTurn } from "@/modules/inspector/schemas";

/**
 * Persistent chat sessions (Phase 6).
 *
 * The browser only ever holds an opaque random token in an HttpOnly cookie.
 * The database stores the SHA-256 of that token, so a database dump cannot be
 * replayed as a valid session cookie.
 *
 * Every function degrades to `null` / no-op when the database is not configured or
 * a query fails: the chat must keep answering ephemerally instead of erroring.
 */

export const CHAT_SESSION_COOKIE = "inspector_sid";

/** Cookie lifetime; capped by the retention window on the server side. */
export const CHAT_SESSION_COOKIE_MAX_AGE_SEC = 60 * 60 * 24 * 30;

/** Hard cap per stored message. Long pastes are trimmed, never stored raw. */
export const MAX_STORED_CONTENT_CHARS = 2000;

/** Upper bound for the economic memory window, whatever env asks for. */
const MAX_MEMORY_TURNS = 16;

export type StoredChatRole = "user" | "advisor" | "system";

export interface ChatSessionHandle {
  id: string;
  /** Raw token to write back to the cookie; only set when freshly minted. */
  issuedToken?: string;
}

export interface ChatMessageInput {
  role: StoredChatRole;
  content: string;
  productSlugs?: string[];
  source?: string;
}

export interface ChatSessionSummary {
  id: string;
  lastMessageAt: string | null;
  createdAt: string;
  messageCount: number;
  lastUserMessage: string | null;
}

export function isChatPersistenceEnabled(): boolean {
  const env = getServerEnv();
  if (env.chatPersistence === "off") return false;
  return hasDatabaseEnv();
}

export function getChatMemoryTurns(): number {
  return Math.min(getServerEnv().chatMemoryTurns, MAX_MEMORY_TURNS);
}

export function getChatRetentionDays(): number {
  return getServerEnv().chatRetentionDays;
}

/** 32 random bytes, base64url. Opaque: carries no user data. */
export function createChatSessionToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashChatSessionToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

/** Reads the opaque token from a raw Cookie header. */
export function readChatSessionToken(request: Request): string | undefined {
  const cookie = request.headers.get("cookie");
  if (!cookie) return undefined;
  const match = cookie.match(
    new RegExp(`(?:^|;\\s*)${CHAT_SESSION_COOKIE}=([^;]+)`)
  );
  const raw = match?.[1]?.trim();
  if (!raw) return undefined;
  // Opaque tokens are base64url; reject anything else instead of querying.
  return /^[A-Za-z0-9_-]{16,128}$/.test(raw) ? raw : undefined;
}

export function trimStoredContent(content: string): string {
  const normalized = content.replace(/\s+/g, " ").trim();
  return normalized.length > MAX_STORED_CONTENT_CHARS
    ? `${normalized.slice(0, MAX_STORED_CONTENT_CHARS - 1)}…`
    : normalized;
}

function logPersistenceFailure(operation: string, error: unknown) {
  console.warn(
    JSON.stringify({
      event: "chat_persistence_degraded",
      operation,
      message: error instanceof Error ? error.message : "unknown",
    })
  );
}

/**
 * Resolves the session for an incoming token, creating one when absent.
 * Returns `null` when persistence is unavailable (caller stays ephemeral).
 */
export async function loadOrCreateChatSession(
  token: string | undefined
): Promise<ChatSessionHandle | null> {
  if (!isChatPersistenceEnabled()) return null;

  try {
    const sb = getDb();

    if (token) {
      const { data, error } = await sb
        .from("chat_sessions")
        .select("id")
        .eq("opaque_token", hashChatSessionToken(token))
        .maybeSingle();
      if (error) throw error;
      if (data) return { id: data.id };
    }

    const issuedToken = createChatSessionToken();
    const { data, error } = await sb
      .from("chat_sessions")
      .insert({ opaque_token: hashChatSessionToken(issuedToken) })
      .select("id")
      .single();
    if (error) throw error;
    return { id: data.id, issuedToken };
  } catch (error) {
    logPersistenceFailure("loadOrCreateChatSession", error);
    return null;
  }
}

/**
 * Economic memory: only the last N turns are replayed into the model context.
 * Older turns stay in the database for support, never in the prompt.
 */
export async function loadRecentTurns(
  sessionId: string,
  limit = getChatMemoryTurns()
): Promise<InspectorChatTurn[]> {
  if (!isChatPersistenceEnabled()) return [];

  try {
    const sb = getDb();
    const { data, error } = await sb
      .from("chat_messages")
      .select("role, content")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(Math.min(limit, MAX_MEMORY_TURNS));
    if (error) throw error;

    return (data ?? [])
      .filter((row: { role: string; content: string }) => row.role === "user" || row.role === "advisor")
      .map((row: { role: string; content: string }) => ({
        role: row.role as InspectorChatTurn["role"],
        content: row.content,
      }))
      .reverse();
  } catch (error) {
    logPersistenceFailure("loadRecentTurns", error);
    return [];
  }
}

export async function appendChatMessages(
  sessionId: string,
  messages: ChatMessageInput[]
): Promise<void> {
  if (!isChatPersistenceEnabled() || messages.length === 0) return;

  const rows = messages
    .map((message) => ({
      session_id: sessionId,
      role: message.role,
      content: trimStoredContent(message.content),
      product_slugs: (message.productSlugs ?? []).slice(0, 8),
      source: message.source ?? null,
    }))
    .filter((row) => row.content.length > 0);

  if (rows.length === 0) return;

  try {
    const sb = getDb();
    const { error } = await sb.from("chat_messages").insert(rows);
    if (error) throw error;

    const { error: touchError } = await sb
      .from("chat_sessions")
      .update({ last_message_at: new Date().toISOString() })
      .eq("id", sessionId);
    if (touchError) throw touchError;
  } catch (error) {
    logPersistenceFailure("appendChatMessages", error);
  }
}

/**
 * Merges stored memory with the turns the client sent.
 * The client history wins when it has context of its own; stored memory only
 * fills the gap when the browser lost its state (new tab, cleared storage).
 */
export function mergeConversationMemory(
  stored: InspectorChatTurn[],
  incoming: InspectorChatTurn[],
  maxTurns = getChatMemoryTurns()
): InspectorChatTurn[] {
  if (incoming.length === 0) return stored.slice(-maxTurns);
  const prefix = incoming.length > 1 ? incoming.slice(0, -1) : stored;
  const latest = incoming[incoming.length - 1];
  return [...prefix, latest].slice(-maxTurns);
}

/**
 * Recent sessions for the operations dashboard. Content is intentionally
 * excluded except the last user question, already trimmed at write time.
 */
export async function listRecentChatSessions(
  limit = 10
): Promise<ChatSessionSummary[] | null> {
  if (!isChatPersistenceEnabled()) return null;

  try {
    const sb = getDb();
    const { data, error } = await sb
      .from("chat_sessions")
      .select("id, created_at, last_message_at")
      .order("last_message_at", { ascending: false, nullsFirst: false })
      .limit(Math.min(Math.max(limit, 1), 50));
    if (error) throw error;

    const sessions = data ?? [];
    if (sessions.length === 0) return [];

    const summaries = await Promise.all(
      sessions.map(async (session: { id: string; created_at: string; last_message_at: string | null }) => {
        const { count } = await sb
          .from("chat_messages")
          .select("id", { count: "exact", head: true })
          .eq("session_id", session.id);

        const { data: lastUser } = await sb
          .from("chat_messages")
          .select("content")
          .eq("session_id", session.id)
          .eq("role", "user")
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle();

        return {
          id: session.id,
          createdAt: session.created_at,
          lastMessageAt: session.last_message_at,
          messageCount: count ?? 0,
          lastUserMessage: lastUser?.content ?? null,
        } satisfies ChatSessionSummary;
      })
    );

    return summaries;
  } catch (error) {
    logPersistenceFailure("listRecentChatSessions", error);
    return null;
  }
}

/** Cookie attributes for the opaque session token. */
export function chatSessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: CHAT_SESSION_COOKIE_MAX_AGE_SEC,
  };
}
