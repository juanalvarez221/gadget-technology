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

/** Absolute upper bound for the opaque cookie (30 days). */
const CHAT_SESSION_COOKIE_MAX_AGE_CAP_SEC = 60 * 60 * 24 * 30;

/** Hard cap per stored message. Long pastes are trimmed, never stored raw. */
export const MAX_STORED_CONTENT_CHARS = 2000;

/** Upper bound for the economic memory window, whatever env asks for. */
const MAX_MEMORY_TURNS = 16;

/** Turns restored into the UI after tab close / refresh (not the LLM window). */
export const MAX_UI_HYDRATE_TURNS = 40;

export type StoredChatRole = "user" | "advisor" | "system";

export interface ChatSessionHandle {
  id: string;
  /** Raw token to write back to the cookie; only set when freshly minted. */
  issuedToken?: string;
  /** ISO timestamp of last activity (message or creation). */
  lastActivityAt?: string | null;
}

export interface ChatMessageInput {
  role: StoredChatRole;
  content: string;
  productSlugs?: string[];
  source?: string;
}

export interface HydratedChatMessage {
  role: "user" | "advisor";
  content: string;
  productIds?: string[];
  createdAt: string;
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

/** Horas de inactividad antes de limpiar el hilo para el visitante. 0 = off. */
export function getChatUserIdleHours(): number {
  return getServerEnv().chatUserIdleHours;
}

/**
 * Cookie lifetime follows chat retention (inactive chats die with the data),
 * hard-capped at 30 days so the browser never keeps an identity forever.
 */
export function getChatSessionCookieMaxAgeSec(): number {
  const fromRetention = getChatRetentionDays() * 24 * 60 * 60;
  return Math.max(
    60 * 60,
    Math.min(fromRetention, CHAT_SESSION_COOKIE_MAX_AGE_CAP_SEC)
  );
}

/**
 * True when the storefront should treat the session as gone for the shopper
 * (fresh welcome, no restored turns). Ops retention cron still owns DB purge.
 */
export function isChatIdleExpiredForUser(
  lastActivityAt: string | null | undefined,
  nowMs = Date.now()
): boolean {
  const hours = getChatUserIdleHours();
  if (hours <= 0) return false;
  if (!lastActivityAt) return false;
  const t = Date.parse(lastActivityAt);
  if (!Number.isFinite(t)) return false;
  return nowMs - t > hours * 60 * 60 * 1000;
}

/** @deprecated Prefer getChatSessionCookieMaxAgeSec(). kept for older imports/tests. */
export const CHAT_SESSION_COOKIE_MAX_AGE_SEC = CHAT_SESSION_COOKIE_MAX_AGE_CAP_SEC;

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
 * If the cookie points at an idle-expired session, mints a fresh one so the
 * shopper (and the LLM memory window) start clean.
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
        .select("id, created_at, last_message_at")
        .eq("opaque_token", hashChatSessionToken(token))
        .maybeSingle();
      if (error) throw error;
      if (data) {
        const lastActivityAt = data.last_message_at ?? data.created_at;
        if (!isChatIdleExpiredForUser(lastActivityAt)) {
          return { id: data.id, lastActivityAt };
        }
        // Idle past user TTL → new session; old row stays for ops until retention cron.
      }
    }

    const issuedToken = createChatSessionToken();
    const { data, error } = await sb
      .from("chat_sessions")
      .insert({ opaque_token: hashChatSessionToken(issuedToken) })
      .select("id, created_at, last_message_at")
      .single();
    if (error) throw error;
    return {
      id: data.id,
      issuedToken,
      lastActivityAt: data.last_message_at ?? data.created_at,
    };
  } catch (error) {
    logPersistenceFailure("loadOrCreateChatSession", error);
    return null;
  }
}

/**
 * Looks up an existing session by cookie token without minting a new one.
 * Used for UI hydrate after tab close / refresh.
 */
export async function findChatSessionByToken(
  token: string | undefined
): Promise<ChatSessionHandle | null> {
  if (!isChatPersistenceEnabled() || !token) return null;

  try {
    const sb = getDb();
    const { data, error } = await sb
      .from("chat_sessions")
      .select("id, created_at, last_message_at")
      .eq("opaque_token", hashChatSessionToken(token))
      .maybeSingle();
    if (error) throw error;
    if (!data) return null;
    return {
      id: data.id,
      lastActivityAt: data.last_message_at ?? data.created_at,
    };
  } catch (error) {
    logPersistenceFailure("findChatSessionByToken", error);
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

/**
 * Full-enough transcript for restoring the chat UI after the tab was closed.
 * Includes product slugs so suggestion cards can reappear.
 */
export async function loadSessionTranscript(
  sessionId: string,
  limit = MAX_UI_HYDRATE_TURNS
): Promise<HydratedChatMessage[]> {
  if (!isChatPersistenceEnabled()) return [];

  try {
    const sb = getDb();
    const { data, error } = await sb
      .from("chat_messages")
      .select("role, content, product_slugs, created_at")
      .eq("session_id", sessionId)
      .order("created_at", { ascending: false })
      .limit(Math.min(Math.max(limit, 1), MAX_UI_HYDRATE_TURNS));
    if (error) throw error;

    return (data ?? [])
      .filter(
        (row: { role: string }) => row.role === "user" || row.role === "advisor"
      )
      .map(
        (row: {
          role: string;
          content: string;
          product_slugs: string[] | null;
          created_at: string;
        }) => {
          const productIds = Array.isArray(row.product_slugs)
            ? row.product_slugs.filter((s) => typeof s === "string").slice(0, 8)
            : [];
          return {
            role: row.role as "user" | "advisor",
            content: row.content,
            productIds: productIds.length > 0 ? productIds : undefined,
            createdAt: row.created_at,
          } satisfies HydratedChatMessage;
        }
      )
      .reverse();
  } catch (error) {
    logPersistenceFailure("loadSessionTranscript", error);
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
    maxAge: getChatSessionCookieMaxAgeSec(),
  };
}

/** Clears the shopper cookie so the next turn cannot revive an idle thread. */
export function clearChatSessionCookieOptions() {
  return {
    ...chatSessionCookieOptions(),
    maxAge: 0,
  };
}
