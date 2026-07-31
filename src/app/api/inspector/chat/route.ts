import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  checkAiCostGuard,
  recordAiFailure,
  recordAiSpend,
} from "@/lib/ai/costGuard.server";
import { checkInspectorRateLimit } from "@/lib/security/rateLimit.server";
import {
  CHAT_SESSION_COOKIE,
  appendChatMessages,
  chatSessionCookieOptions,
  loadOrCreateChatSession,
  loadRecentTurns,
  mergeConversationMemory,
  readChatSessionToken,
} from "@/modules/inspector/chatPersistence.server";
import { runInspectorOrchestrator } from "@/modules/inspector/orchestrator";
import type { InspectorChatTurn } from "@/modules/inspector/schemas";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  messages?: InspectorChatTurn[];
  lastProductIds?: string[];
  /** Texto suelto si el cliente no manda historial completo */
  message?: string;
}

function sanitizeMessages(raw: unknown): InspectorChatTurn[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((item) => {
      if (!item || typeof item !== "object") return null;
      const m = item as { role?: unknown; content?: unknown };
      if (m.role !== "user" && m.role !== "advisor") return null;
      if (typeof m.content !== "string") return null;
      const content = m.content.trim();
      if (!content || content.length > 4000) return null;
      return { role: m.role, content };
    })
    .filter((m): m is InspectorChatTurn => !!m)
    .slice(-16);
}

function clientIp(request: Request): string {
  const xf = request.headers.get("x-forwarded-for");
  if (xf) {
    const first = xf.split(",")[0]?.trim();
    if (first) return first;
  }
  return request.headers.get("x-real-ip")?.trim() || "unknown";
}

function sessionKeyFromToken(token: string | undefined): string | undefined {
  if (!token) return undefined;
  return createHash("sha256").update(token).digest("hex").slice(0, 16);
}

function sessionHashForLog(sessionKey: string | undefined, ip: string): string {
  if (sessionKey) return sessionKey;
  return createHash("sha256").update(`ip:${ip}`).digest("hex").slice(0, 16);
}

function logUsage(fields: Record<string, unknown>) {
  console.info(
    JSON.stringify({
      event: "inspector_usage",
      ...fields,
    })
  );
}

/** Attaches the opaque session cookie when a session was just minted. */
function withSessionCookie(
  response: NextResponse,
  issuedToken: string | undefined
): NextResponse {
  if (issuedToken) {
    response.cookies.set(
      CHAT_SESSION_COOKIE,
      issuedToken,
      chatSessionCookieOptions()
    );
  }
  return response;
}

export async function POST(request: Request) {
  const ip = clientIp(request);
  const cookieToken = readChatSessionToken(request);
  const sessionKey = sessionKeyFromToken(cookieToken);
  const sessionHash = sessionHashForLog(sessionKey, ip);

  const rate = await checkInspectorRateLimit({ ip, sessionKey });
  if (!rate.success) {
    logUsage({
      sessionHash,
      source: "rate_limited",
      backend: rate.backend,
      limit: rate.limit,
      remaining: rate.remaining,
    });
    return NextResponse.json(
      { error: "Demasiadas solicitudes. Probá de nuevo en un momento." },
      {
        status: 429,
        headers: {
          "Retry-After": String(rate.retryAfterSec),
          "X-RateLimit-Limit": String(rate.limit),
          "X-RateLimit-Remaining": String(rate.remaining),
        },
      }
    );
  }

  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "JSON inválido" }, { status: 400 });
  }

  let messages = sanitizeMessages(body.messages);
  if (messages.length === 0 && typeof body.message === "string" && body.message.trim()) {
    messages = [{ role: "user", content: body.message.trim().slice(0, 4000) }];
  }

  if (messages.length === 0) {
    return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });
  }

  const lastProductIds = Array.isArray(body.lastProductIds)
    ? body.lastProductIds
        .filter((id): id is string => typeof id === "string")
        .slice(0, 8)
    : undefined;

  // Persistence is best-effort: a null session keeps the chat fully ephemeral.
  const session = await loadOrCreateChatSession(cookieToken);
  const storedTurns = session ? await loadRecentTurns(session.id) : [];
  const conversation = mergeConversationMemory(storedTurns, messages);
  const latestUserTurn = messages[messages.length - 1];

  const cost = await checkAiCostGuard();
  const allowOpenAI = cost.allowed;

  if (!cost.allowed) {
    logUsage({
      sessionHash,
      source: "budget_blocked",
      reason: cost.reason,
      spentUsd: cost.spentUsd,
      budgetUsd: cost.budgetUsd,
    });
    // Still run orchestrator in deterministic/fallback mode — no OpenAI.
    // For explicit budget exceeded on an LLM-bound path, return 429/402 without OpenAI.
    // Deterministic intents never call OpenAI; for LLM intents we refuse paid path.
  }

  const result = await runInspectorOrchestrator(
    { messages: conversation, lastProductIds },
    {
      allowOpenAI,
      sessionHash,
      onOpenAiUsage: async (usage) => {
        await recordAiSpend(usage.costUsdEstimate);
      },
      onOpenAiFailure: async () => {
        await recordAiFailure();
      },
    }
  );

  if (session && latestUserTurn) {
    await appendChatMessages(session.id, [
      { role: "user", content: latestUserTurn.content },
      {
        role: "advisor",
        content: result.content,
        productSlugs: result.productIds,
        source: result.source,
      },
    ]);
  }

  // If we needed OpenAI but budget/circuit blocked it, surface 429/402 when
  // the reply came from fallback solely due to that block (not missing key).
  if (
    !allowOpenAI &&
    result.source === "fallback" &&
    cost.reason === "budget_exceeded"
  ) {
    logUsage({
      sessionHash,
      source: "budget_exceeded",
      spentUsd: cost.spentUsd,
      budgetUsd: cost.budgetUsd,
      intent: result.intent,
    });
    return withSessionCookie(
      NextResponse.json(
        {
          error:
            "Presupuesto diario de IA agotado. Usá el motor local o reintentá mañana.",
          content: result.content,
          productIds: result.productIds,
          source: result.source,
        },
        { status: 402 }
      ),
      session?.issuedToken
    );
  }

  if (
    !allowOpenAI &&
    result.source === "fallback" &&
    cost.reason === "circuit_open"
  ) {
    logUsage({
      sessionHash,
      source: "circuit_open",
      intent: result.intent,
    });
    return withSessionCookie(
      NextResponse.json(
        {
          error: "Servicio de IA temporalmente limitado. Reintentá en un momento.",
          content: result.content,
          productIds: result.productIds,
          source: result.source,
        },
        {
          status: 429,
          headers: { "Retry-After": "60" },
        }
      ),
      session?.issuedToken
    );
  }

  logUsage({
    sessionHash,
    persisted: Boolean(session),
    source: result.source,
    intent: result.intent,
    tokens: result.usage?.totalTokens,
    promptTokens: result.usage?.promptTokens,
    completionTokens: result.usage?.completionTokens,
    costUsdEstimate: result.usage?.costUsdEstimate,
    model: result.usage?.model,
  });

  return withSessionCookie(
    NextResponse.json({
      content: result.content,
      productIds: result.productIds,
      source: result.source,
      ...(result.warning ? { warning: result.warning } : {}),
    }),
    session?.issuedToken
  );
}
