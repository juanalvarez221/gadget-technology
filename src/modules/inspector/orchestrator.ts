/**
 * Inspector orchestrator: deterministic-first, then OpenAI with SMALL tool context.
 * Never injects the full catalog into the system prompt.
 */
import { AGENT_NAME, AGENT_ROLE, SITE_NAME } from "@/lib/constants";
import { adviseAsInspector } from "@/lib/inspectorEngine";
import { validProductSlugs } from "@/lib/inspectorCatalogContext";
import { estimateTokenCostUsd } from "@/config/ai-pricing";
import { routeInspectorQuery } from "@/modules/inspector/router";
import {
  formatToolBundleForPrompt,
  gatherToolsForQuery,
} from "@/modules/inspector/tools";
import type {
  InspectorAiJson,
  InspectorChatTurn,
  InspectorOrchestratorRequest,
  InspectorOrchestratorResult,
  InspectorUsageLog,
} from "@/modules/inspector/schemas";

interface OpenAiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface OpenAiCompletionResponse {
  choices?: Array<{ message?: { content?: string } }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
  };
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function buildSystemPrompt(
  toolContext: string,
  lastProductIds?: string[]
): string {
  const last =
    lastProductIds && lastProductIds.length > 0
      ? `Últimos productos sugeridos en la conversación (slugs): ${lastProductIds.join(", ")}.`
      : "Aún no hay productos sugeridos en este hilo.";

  return [
    `Sos ${AGENT_NAME}, ${AGENT_ROLE} en ${SITE_NAME} (Colombia).`,
    "Tu trabajo: filtrar el catálogo, comparar specs reales y orientar la compra correcta — no empujar lo más caro.",
    "",
    "Capacidades cuando apliquen: entender (preguntar uso/presupuesto), asesorar, comparar, filtrar por COP, complementar, atender políticas.",
    "",
    "Reglas:",
    "- Respondé en español neutro latinoamericano, tono preciso, técnico y directo.",
    "- SOLO recomendá productos que aparezcan en el bloque de herramientas (campo slug).",
    "- productIds debe ser un array de slugs válidos de ese bloque (máx. 4). Si no hay productos, [].",
    "- No inventes precios, specs ni stock. Usá solo los datos de herramientas.",
    "- No uses markdown de tablas; párrafos cortos y listas numeradas simples.",
    "- Si falta info crítica, pedila en 1–3 preguntas concretas.",
    "- Si preguntan por algo fuera de las herramientas, decilo y ofrecé la alternativa más cercana del bloque.",
    "",
    last,
    "",
    toolContext,
    "",
    "Respuesta OBLIGATORIA en JSON estricto:",
    '{"content":"texto al usuario","productIds":["slug-opcional"]}',
  ].join("\n");
}

function toOpenAiMessages(
  messages: InspectorChatTurn[],
  toolContext: string,
  lastProductIds?: string[]
): OpenAiMessage[] {
  const mapped: OpenAiMessage[] = messages
    .filter((m) => m.content.trim().length > 0)
    .slice(-12)
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.content,
    }));

  return [
    { role: "system", content: buildSystemPrompt(toolContext, lastProductIds) },
    ...mapped,
  ];
}

function parseInspectorJson(raw: string): InspectorAiJson {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/);
  const candidate = fenced?.[1]?.trim() ?? trimmed;

  let parsed: unknown;
  try {
    parsed = JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf("{");
    const end = candidate.lastIndexOf("}");
    if (start >= 0 && end > start) {
      parsed = JSON.parse(candidate.slice(start, end + 1));
    } else {
      throw new Error("Respuesta del modelo no es JSON válido");
    }
  }

  if (!parsed || typeof parsed !== "object") {
    throw new Error("JSON del Inspector inválido");
  }

  const obj = parsed as { content?: unknown; productIds?: unknown };
  const content =
    typeof obj.content === "string" && obj.content.trim()
      ? obj.content.trim()
      : "No pude armar una respuesta clara. Contame qué buscás, el uso y un tope en COP.";

  const allowed = validProductSlugs();
  const productIds = Array.isArray(obj.productIds)
    ? obj.productIds
        .filter((id): id is string => typeof id === "string")
        .map((id) => id.trim())
        .filter((id) => allowed.has(id))
        .filter((id, i, arr) => arr.indexOf(id) === i)
        .slice(0, 4)
    : [];

  return { content, productIds };
}

export interface OpenAiCallResult {
  reply: InspectorAiJson;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    costUsdEstimate: number;
    model: string;
  };
}

/**
 * OpenAI completion with tool-scoped context only (no full catalog).
 * Exported for cost-guard / unit spies.
 */
export async function callInspectorOpenAI(
  request: InspectorOrchestratorRequest,
  toolContext: string,
  options: { signal?: AbortSignal } = {}
): Promise<OpenAiCallResult> {
  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("OPENAI_API_KEY no configurada");
  }

  const model = process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini";
  const maxTokens = readPositiveInt("OPENAI_MAX_TOKENS", 800);
  const timeoutMs = readPositiveInt("OPENAI_TIMEOUT_MS", 20_000);

  const userTurns = request.messages.filter((m) => m.role === "user");
  if (userTurns.length === 0) {
    return {
      reply: {
        content:
          "Escribí tu consulta cuando quieras. Estoy para filtrar el catálogo con criterio.",
        productIds: [],
      },
      usage: {
        promptTokens: 0,
        completionTokens: 0,
        totalTokens: 0,
        costUsdEstimate: 0,
        model,
      },
    };
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const onOuterAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onOuterAbort);

  try {
    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model,
        temperature: 0.4,
        max_tokens: maxTokens,
        response_format: { type: "json_object" },
        messages: toOpenAiMessages(
          request.messages,
          toolContext,
          request.lastProductIds
        ),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`OpenAI ${res.status}: ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as OpenAiCompletionResponse;
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) {
      throw new Error("OpenAI no devolvió contenido");
    }

    const promptTokens = data.usage?.prompt_tokens ?? 0;
    const completionTokens = data.usage?.completion_tokens ?? 0;
    const totalTokens =
      data.usage?.total_tokens ?? promptTokens + completionTokens;

    return {
      reply: parseInspectorJson(raw),
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        costUsdEstimate: estimateTokenCostUsd(model, promptTokens, completionTokens),
        model,
      },
    };
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", onOuterAbort);
  }
}

function latestUserText(messages: InspectorChatTurn[]): string {
  return [...messages].reverse().find((m) => m.role === "user")?.content ?? "";
}

function recentUserTexts(messages: InspectorChatTurn[]): string[] {
  return messages
    .filter((m) => m.role === "user")
    .slice(-6)
    .map((m) => m.content);
}

export interface OrchestratorDeps {
  /** When false, skip OpenAI even for llm intents (budget / circuit / missing key). */
  allowOpenAI?: boolean;
  sessionHash?: string;
  signal?: AbortSignal;
  /** Called after a successful OpenAI response with token usage. */
  onOpenAiUsage?: (usage: OpenAiCallResult["usage"]) => void | Promise<void>;
  /** Called when OpenAI throws (for circuit breaker). */
  onOpenAiFailure?: () => void | Promise<void>;
}

/**
 * Main entry: deterministic router → tools + OpenAI → local fallback.
 */
export async function runInspectorOrchestrator(
  request: InspectorOrchestratorRequest,
  deps: OrchestratorDeps = {}
): Promise<InspectorOrchestratorResult> {
  const sessionHash = deps.sessionHash ?? "anon";
  const allowOpenAI = deps.allowOpenAI !== false;
  const text = latestUserText(request.messages);
  const ctx = {
    lastProductIds: request.lastProductIds,
    recentUserTexts: recentUserTexts(request.messages),
  };

  const decision = routeInspectorQuery(text, ctx);

  if (decision.mode === "deterministic") {
    const usage: InspectorUsageLog = {
      sessionHash,
      source: "deterministic",
      intent: decision.intent,
    };
    return {
      content: decision.reply.content,
      productIds: decision.reply.productIds,
      source: "deterministic",
      intent: decision.intent,
      usage,
    };
  }

  const hasKey = Boolean(process.env.OPENAI_API_KEY?.trim());
  if (!allowOpenAI || !hasKey) {
    const fallback = adviseAsInspector(text, ctx);
    return {
      content: fallback.content,
      productIds: fallback.productIds,
      source: "fallback",
      intent: decision.intent,
      warning: hasKey
        ? "El Inspector respondió en modo local (presupuesto o circuito)."
        : "Falta OPENAI_API_KEY; se usó el motor local.",
      usage: {
        sessionHash,
        source: "fallback",
        intent: decision.intent,
      },
    };
  }

  const tools = gatherToolsForQuery(text, request.lastProductIds ?? []);
  const toolContext = formatToolBundleForPrompt(tools);

  try {
    const ai = await callInspectorOpenAI(request, toolContext, {
      signal: deps.signal,
    });
    await deps.onOpenAiUsage?.(ai.usage);

    return {
      content: ai.reply.content,
      productIds:
        ai.reply.productIds.length > 0 ? ai.reply.productIds : undefined,
      source: "openai",
      intent: decision.intent,
      usage: {
        sessionHash,
        source: "openai",
        intent: decision.intent,
        promptTokens: ai.usage.promptTokens,
        completionTokens: ai.usage.completionTokens,
        totalTokens: ai.usage.totalTokens,
        costUsdEstimate: ai.usage.costUsdEstimate,
        model: ai.usage.model,
      },
    };
  } catch (err) {
    await deps.onOpenAiFailure?.();
    console.error(
      "[inspector]",
      err instanceof Error ? err.message : err
    );

    const fallback = adviseAsInspector(text, ctx);
    return {
      content: fallback.content,
      productIds: fallback.productIds,
      source: "fallback",
      intent: decision.intent,
      warning:
        "El Inspector respondió en modo local por un error temporal de IA.",
      usage: {
        sessionHash,
        source: "fallback",
        intent: decision.intent,
      },
    };
  }
}
