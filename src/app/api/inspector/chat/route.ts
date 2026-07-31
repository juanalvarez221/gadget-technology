import { createHash } from "node:crypto";
import { NextResponse } from "next/server";
import {
  checkAiCostGuard,
  recordAiFailure,
  recordAiSpend,
} from "@/lib/ai/costGuard.server";
import { checkInspectorRateLimit } from "@/lib/security/rateLimit.server";
import {
  BODY_LIMITS,
  assertRequestBodyWithinLimit,
  assertSameOriginRequest,
  redactForLogs,
} from "@/lib/security/requestGuard.server";
import { buildWhatsAppUrl } from "@/lib/whatsapp";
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
import {
  recordAiUsageEvent,
  recordCommercialHandoff,
  recordRecommendationEvent,
} from "@/modules/inspector/telemetry.server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

interface Body {
  messages?: InspectorChatTurn[];
  lastProductIds?: string[];
  message?: string;
  weakTurnStreak?: number;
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

function productNamesFromSlugs(slugs: string[] | undefined): string[] {
  // Names resolved client-side for cards; WhatsApp summary uses slugs if needed.
  return (slugs ?? []).slice(0, 5);
}

export async function POST(request: Request) {
  const originCheck = assertSameOriginRequest(request);
  if (!originCheck.ok) {
    return NextResponse.json(
      { error: originCheck.message },
      { status: originCheck.status }
    );
  }

  const sizeCheck = assertRequestBodyWithinLimit(
    request,
    BODY_LIMITS.inspector
  );
  if (!sizeCheck.ok) {
    return NextResponse.json(
      { error: sizeCheck.message },
      { status: sizeCheck.status }
    );
  }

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
  if (
    messages.length === 0 &&
    typeof body.message === "string" &&
    body.message.trim()
  ) {
    messages = [{ role: "user", content: body.message.trim().slice(0, 4000) }];
  }

  if (messages.length === 0) {
    return NextResponse.json({ error: "Falta el mensaje" }, { status: 400 });
  }

  const lastProductIds = Array.isArray(body.lastProductIds)
    ? body.lastProductIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim().slice(0, 120))
        .slice(0, 8)
    : undefined;

  const weakTurnStreak =
    typeof body.weakTurnStreak === "number" &&
    Number.isInteger(body.weakTurnStreak) &&
    body.weakTurnStreak >= 0
      ? Math.min(body.weakTurnStreak, 20)
      : 0;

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
  }

  const result = await runInspectorOrchestrator(
    { messages: conversation, lastProductIds, weakTurnStreak },
    {
      allowOpenAI,
      sessionHash,
      onOpenAiUsage: async (usage) => {
        await recordAiSpend(usage.costUsdEstimate);
        await recordAiUsageEvent({
          sessionId: session?.id,
          model: usage.model,
          promptTokens: usage.promptTokens,
          completionTokens: usage.completionTokens,
          estimatedCostUsd: usage.costUsdEstimate,
          success: true,
        });
      },
      onOpenAiFailure: async () => {
        await recordAiFailure();
        await recordAiUsageEvent({
          sessionId: session?.id,
          success: false,
          errorCode: "openai_error",
        });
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

  if (result.productIds?.length) {
    await recordRecommendationEvent({
      sessionId: session?.id,
      productSlugs: result.productIds,
      reason: result.intent,
    });
  }

  let handoffPayload:
    | {
        channel: "whatsapp";
        reason: string;
        label: string;
        url: string;
      }
    | undefined;

  if (result.handoff) {
    const summary = redactForLogs(latestUserTurn?.content ?? "", 400);
    const url = buildWhatsAppUrl({
      type: "inspector-handoff",
      reasonLabel: result.handoff.label,
      summary: summary || "Consulta desde el Inspector web.",
      productNames: productNamesFromSlugs(result.productIds),
    });
    handoffPayload = {
      channel: "whatsapp",
      reason: result.handoff.reason,
      label: result.handoff.label,
      url,
    };
    await recordCommercialHandoff({
      sessionId: session?.id,
      channel: "whatsapp",
      reason: result.handoff.reason,
      label: result.handoff.label,
      userSnippet: summary,
      productSlugs: result.productIds,
    });
  }

  const jsonBody = {
    content: result.content,
    productIds: result.productIds,
    source: result.source,
    weakTurnStreak: result.weakTurnStreak ?? 0,
    ...(result.warning ? { warning: result.warning } : {}),
    ...(handoffPayload ? { handoff: handoffPayload } : {}),
  };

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
          ...jsonBody,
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
          error:
            "Servicio de IA temporalmente limitado. Reintentá en un momento.",
          ...jsonBody,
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
    handoff: result.handoff?.reason,
    snippet: redactForLogs(latestUserTurn?.content ?? "", 80),
  });

  return withSessionCookie(
    NextResponse.json(jsonBody),
    session?.issuedToken
  );
}
