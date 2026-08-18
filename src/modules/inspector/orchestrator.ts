/**
 * Inspector orchestrator: social intents local; advisory via Groq/Gemini/OpenAI with SMALL tool context.
 * Never injects the full catalog into the system prompt.
 * Escalates to WhatsApp handoff when policy says the AI cannot close the need.
 */
import { estimateTokenCostUsd } from "@/config/ai-pricing";
import { adviseAsInspector } from "@/lib/inspectorEngine";
import { catalogAls } from "@/lib/catalog/runtime";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import {
  resolveInspectorLlmOrder,
  type LlmProviderId,
} from "@/lib/ai/llmProviders.server";
import {
  isGroqCircuitOpen,
  recordGroqOutcome,
  retryWithExponentialBackoff,
} from "@/lib/ai/groqResilience.server";
import { isInspectorLlmEnabled } from "@/lib/security/inspectorGateway.server";
import { routeInspectorQuery } from "@/modules/inspector/router";
import { buildInspectorSystemPrompt } from "@/modules/inspector/systemPrompt";
import {
  appendHandoffNudge,
  evaluateHandoff,
  isWeakAdvisorTurn,
} from "@/modules/inspector/handoffPolicy";
import {
  formatToolBundleForPrompt,
  gatherToolsForQuery,
} from "@/modules/inspector/tools";
import { persistWeakTurn } from "@/modules/inspector/evaluationPersistence.server";
import { loadKnowledgeLinesForPrompt } from "@/modules/inspector/knowledge.server";
import { parseInspectorJsonContract } from "@/modules/inspector/outputContract";
import { applyInspectorOutputPolicy } from "@/modules/inspector/outputPolicy";
import {
  inferClientPersona,
  type ClientPersona,
} from "@/modules/inspector/persona";
import type {
  InspectorAiJson,
  InspectorChatTurn,
  InspectorOrchestratorRequest,
  InspectorOrchestratorResult,
  InspectorSource,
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

interface GeminiPart {
  text?: string;
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    totalTokenCount?: number;
  };
}

function readPositiveInt(name: string, fallback: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const n = Number(raw);
  return Number.isFinite(n) && n > 0 ? Math.floor(n) : fallback;
}

function conversationBlobFrom(messages: InspectorChatTurn[]): string {
  return messages
    .filter((m) => m.role === "user")
    .map((m) => m.content)
    .join("\n");
}

function toOpenAiMessages(
  messages: InspectorChatTurn[],
  toolContext: string,
  lastProductIds?: string[],
  persona?: ClientPersona
): OpenAiMessage[] {
  const mapped: OpenAiMessage[] = messages
    .filter((m) => m.content.trim().length > 0)
    .slice(-12)
    .map((m) => ({
      role: m.role === "user" ? "user" : "assistant",
      content: m.content,
    }));

  return [
    {
      role: "system",
      content: buildInspectorSystemPrompt(toolContext, lastProductIds, persona),
    },
    ...mapped,
  ];
}

/** Gemini requires alternating user/model turns; merge consecutive same-role. */
function toGeminiContents(
  messages: InspectorChatTurn[]
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const mapped = messages
    .filter((m) => m.content.trim().length > 0)
    .slice(-12)
    .map((m) => ({
      role: (m.role === "user" ? "user" : "model") as "user" | "model",
      text: m.content,
    }));

  const merged: Array<{
    role: "user" | "model";
    parts: Array<{ text: string }>;
  }> = [];
  for (const turn of mapped) {
    const last = merged[merged.length - 1];
    if (last && last.role === turn.role) {
      last.parts[0]!.text = `${last.parts[0]!.text}\n${turn.text}`;
    } else {
      merged.push({ role: turn.role, parts: [{ text: turn.text }] });
    }
  }

  if (merged.length > 0 && merged[0]!.role !== "user") {
    merged.unshift({
      role: "user",
      parts: [{ text: "(continúa la asesoría)" }],
    });
  }

  return merged;
}

function parseInspectorJson(raw: string): InspectorAiJson {
  return parseInspectorJsonContract(raw);
}

export interface LlmCallResult {
  reply: InspectorAiJson;
  provider: LlmProviderId;
  usage: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
    costUsdEstimate: number;
    model: string;
  };
}

/** @deprecated Prefer LlmCallResult — kept for spies / older imports. */
export type OpenAiCallResult = Omit<LlmCallResult, "provider">;

function emptyUsage(model: string): LlmCallResult["usage"] {
  return {
    promptTokens: 0,
    completionTokens: 0,
    totalTokens: 0,
    costUsdEstimate: 0,
    model,
  };
}

function emptyGreeting(model: string, provider: LlmProviderId): LlmCallResult {
  return {
    provider,
    reply: {
      content:
        "Escribí tu consulta cuando quieras. Estoy para filtrar el catálogo con criterio.",
      productIds: [],
      confidence: 1,
    },
    usage: emptyUsage(model),
  };
}

interface OpenAiCompatibleConfig {
  provider: "openai" | "groq";
  label: string;
  apiKey: string;
  model: string;
  maxTokens: number;
  timeoutMs: number;
  url: string;
  temperature: number;
}

async function callOpenAiCompatibleChat(
  request: InspectorOrchestratorRequest,
  toolContext: string,
  config: OpenAiCompatibleConfig,
  options: { signal?: AbortSignal } = {}
): Promise<LlmCallResult> {
  const userTurns = request.messages.filter((m) => m.role === "user");
  if (userTurns.length === 0) {
    return emptyGreeting(config.model, config.provider);
  }

  const persona = inferClientPersona(conversationBlobFrom(request.messages));
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), config.timeoutMs);
  const onOuterAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onOuterAbort);

  try {
    const res = await fetch(config.url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: config.model,
        temperature: config.temperature,
        max_tokens: config.maxTokens,
        response_format: { type: "json_object" },
        messages: toOpenAiMessages(
          request.messages,
          toolContext,
          request.lastProductIds,
          persona
        ),
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`${config.label} ${res.status}: ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as OpenAiCompletionResponse;
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) {
      throw new Error(`${config.label} no devolvió contenido`);
    }

    const promptTokens = data.usage?.prompt_tokens ?? 0;
    const completionTokens = data.usage?.completion_tokens ?? 0;
    const totalTokens =
      data.usage?.total_tokens ?? promptTokens + completionTokens;

    return {
      provider: config.provider,
      reply: parseInspectorJson(raw),
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        costUsdEstimate: estimateTokenCostUsd(
          config.model,
          promptTokens,
          completionTokens
        ),
        model: config.model,
      },
    };
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", onOuterAbort);
  }
}

/**
 * Groq completion (OpenAI-compatible) with tool-scoped context only.
 */
export async function callInspectorGroq(
  request: InspectorOrchestratorRequest,
  toolContext: string,
  options: { signal?: AbortSignal } = {}
): Promise<LlmCallResult> {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GROQ_API_KEY no configurada");
  }

  return callOpenAiCompatibleChat(
    request,
    toolContext,
    {
      provider: "groq",
      label: "Groq",
      apiKey,
      model: process.env.GROQ_MODEL?.trim() || "llama-3.3-70b-versatile",
      maxTokens: readPositiveInt("GROQ_MAX_TOKENS", 800),
      timeoutMs: readPositiveInt("GROQ_TIMEOUT_MS", 20_000),
      url: "https://api.groq.com/openai/v1/chat/completions",
      temperature: 0.28,
    },
    options
  );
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

  const result = await callOpenAiCompatibleChat(
    request,
    toolContext,
    {
      provider: "openai",
      label: "OpenAI",
      apiKey,
      model: process.env.OPENAI_MODEL?.trim() || "gpt-4o-mini",
      maxTokens: readPositiveInt("OPENAI_MAX_TOKENS", 800),
      timeoutMs: readPositiveInt("OPENAI_TIMEOUT_MS", 20_000),
      url: "https://api.openai.com/v1/chat/completions",
      temperature: 0.22,
    },
    options
  );
  return { reply: result.reply, usage: result.usage };
}

/**
 * Gemini generateContent with the same tool-scoped prompt contract as OpenAI.
 */
export async function callInspectorGemini(
  request: InspectorOrchestratorRequest,
  toolContext: string,
  options: { signal?: AbortSignal } = {}
): Promise<LlmCallResult> {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("GEMINI_API_KEY no configurada");
  }

  const model = process.env.GEMINI_MODEL?.trim() || "gemini-2.5-flash";
  const maxTokens = readPositiveInt("GEMINI_MAX_TOKENS", 800);
  const timeoutMs = readPositiveInt("GEMINI_TIMEOUT_MS", 20_000);

  const userTurns = request.messages.filter((m) => m.role === "user");
  if (userTurns.length === 0) {
    return emptyGreeting(model, "gemini");
  }

  const contents = toGeminiContents(request.messages);
  if (contents.length === 0) {
    return emptyGreeting(model, "gemini");
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  const onOuterAbort = () => controller.abort();
  options.signal?.addEventListener("abort", onOuterAbort);

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  try {
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": apiKey,
      },
      signal: controller.signal,
      body: JSON.stringify({
        systemInstruction: {
          parts: [
            {
              text: buildInspectorSystemPrompt(
                toolContext,
                request.lastProductIds,
                inferClientPersona(conversationBlobFrom(request.messages))
              ),
            },
          ],
        },
        contents,
        generationConfig: {
          temperature: 0.22,
          maxOutputTokens: maxTokens,
          responseMimeType: "application/json",
        },
      }),
    });

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini ${res.status}: ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as GeminiGenerateResponse;
    const raw = data.candidates?.[0]?.content?.parts
      ?.map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!raw) {
      throw new Error("Gemini no devolvió contenido");
    }

    const promptTokens = data.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens = data.usageMetadata?.candidatesTokenCount ?? 0;
    const totalTokens =
      data.usageMetadata?.totalTokenCount ?? promptTokens + completionTokens;

    return {
      provider: "gemini",
      reply: parseInspectorJson(raw),
      usage: {
        promptTokens,
        completionTokens,
        totalTokens,
        costUsdEstimate: estimateTokenCostUsd(
          model,
          promptTokens,
          completionTokens
        ),
        model,
      },
    };
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", onOuterAbort);
  }
}

/**
 * Groq first (retries + circuit). Other clouds only if INSPECTOR_LLM_FALLBACK=1
 * or the operator forced AI_LLM_PROVIDER.
 */
export async function callInspectorLlm(
  request: InspectorOrchestratorRequest,
  toolContext: string,
  options: { signal?: AbortSignal } = {}
): Promise<LlmCallResult> {
  const order = resolveInspectorLlmOrder();
  if (order.length === 0) {
    throw new Error("Ningún proveedor LLM configurado");
  }

  let lastError: unknown;
  for (const provider of order) {
    try {
      if (provider === "groq") {
        if (isGroqCircuitOpen()) {
          console.warn(
            JSON.stringify({
              event: "inspector_groq_circuit_skip",
              action: "local_or_next_provider",
            })
          );
          lastError = new Error("GROQ_CIRCUIT_OPEN");
          continue;
        }
        const result = await retryWithExponentialBackoff(
          () => callInspectorGroq(request, toolContext, options),
          { attempts: 3, signal: options.signal, label: "groq" }
        );
        recordGroqOutcome(true);
        return result;
      }
      if (provider === "gemini") {
        return await callInspectorGemini(request, toolContext, options);
      }
      const openai = await callInspectorOpenAI(request, toolContext, options);
      return { ...openai, provider: "openai" };
    } catch (err) {
      lastError = err;
      if (provider === "groq") {
        recordGroqOutcome(false);
      }
      console.error(
        `[inspector] ${provider} failed:`,
        err instanceof Error ? err.message : err
      );
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("Todos los proveedores LLM fallaron");
}

function providerToSource(provider: LlmProviderId): InspectorSource {
  if (provider === "gemini") return "gemini";
  if (provider === "groq") return "groq";
  return "openai";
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

function withHandoff(
  base: InspectorOrchestratorResult,
  userText: string,
  modelEscalate?: boolean,
  confidence?: number
): InspectorOrchestratorResult {
  const weakBase = base.weakTurnStreak ?? 0;
  const weakNext = isWeakAdvisorTurn({
    productIds: base.productIds,
    source: base.source,
    content: base.content,
  })
    ? weakBase + 1
    : 0;

  const decision = evaluateHandoff({
    userText,
    replyContent: base.content,
    productIds: base.productIds,
    source: base.source,
    modelEscalate,
    confidence,
    weakTurnStreak: weakNext,
  });

  if (!decision.escalate || !decision.reason) {
    return { ...base, weakTurnStreak: weakNext, confidence };
  }

  return {
    ...base,
    content: appendHandoffNudge(base.content, decision.label),
    handoff: {
      channel: "whatsapp",
      reason: decision.reason,
      label: decision.label,
    },
    weakTurnStreak: weakNext,
    confidence,
  };
}

function rememberWeakTurn(input: {
  sessionHash: string;
  userText: string;
  result: InspectorOrchestratorResult;
  allowProducts?: boolean;
  discoveryPhase?: string;
  droppedSlugs?: string[];
  unsellableSlugs?: string[];
}): void {
  void persistWeakTurn({
    sessionHash: input.sessionHash,
    userText: input.userText,
    replyContent: input.result.content,
    intent: input.result.intent,
    source: input.result.source,
    productIds: input.result.productIds,
    droppedSlugs: input.droppedSlugs,
    unsellableSlugs: input.unsellableSlugs,
    allowProducts: input.allowProducts,
    discoveryPhase: input.discoveryPhase,
    weakTurnStreak: input.result.weakTurnStreak ?? 0,
  });
}

export interface OrchestratorDeps {
  /** When false, skip cloud LLM even for llm intents (budget / circuit / missing key). */
  allowOpenAI?: boolean;
  /** Alias of allowOpenAI (preferred name). */
  allowLlm?: boolean;
  sessionHash?: string;
  signal?: AbortSignal;
  /** Called after a successful LLM response with token usage. */
  onOpenAiUsage?: (usage: LlmCallResult["usage"]) => void | Promise<void>;
  onLlmUsage?: (
    usage: LlmCallResult["usage"],
    provider: LlmProviderId
  ) => void | Promise<void>;
  /** Called when all LLM providers throw (for circuit breaker). */
  onOpenAiFailure?: () => void | Promise<void>;
  onLlmFailure?: (provider?: LlmProviderId) => void | Promise<void>;
}

/**
 * Main entry: deterministic router → Groq (retries/circuit) → local motor → handoff policy.
 */
export async function runInspectorOrchestrator(
  request: InspectorOrchestratorRequest,
  deps: OrchestratorDeps = {}
): Promise<InspectorOrchestratorResult> {
  const snapshot = await getCatalogSnapshot();
  return catalogAls.run(snapshot, () =>
    runInspectorOrchestratorScoped(request, deps)
  );
}

async function runInspectorOrchestratorScoped(
  request: InspectorOrchestratorRequest,
  deps: OrchestratorDeps
): Promise<InspectorOrchestratorResult> {
  const sessionHash = deps.sessionHash ?? "anon";
  const allowLlm =
    (deps.allowLlm ?? deps.allowOpenAI) !== false && isInspectorLlmEnabled();
  const text = latestUserText(request.messages);
  const weakTurnStreak = request.weakTurnStreak ?? 0;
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
    const result = withHandoff(
      {
        content: decision.reply.content,
        productIds: decision.reply.productIds,
        source: "deterministic",
        intent: decision.intent,
        usage,
        weakTurnStreak,
      },
      text
    );
    rememberWeakTurn({ sessionHash, userText: text, result });
    return result;
  }

  const providers = resolveInspectorLlmOrder();
  if (!allowLlm || providers.length === 0) {
    const fallback = adviseAsInspector(text, ctx);
    const result = withHandoff(
      {
        content: fallback.content,
        productIds: fallback.productIds,
        source: "fallback",
        intent: decision.intent,
        warning: !isInspectorLlmEnabled()
          ? "IA desactivada (AI_ENABLED); motor local."
          : providers.length === 0
            ? "Falta GROQ_API_KEY; se usó el motor local."
            : undefined,
        usage: {
          sessionHash,
          source: "fallback",
          intent: decision.intent,
        },
        weakTurnStreak,
      },
      text
    );
    rememberWeakTurn({ sessionHash, userText: text, result });
    return result;
  }

  const blob = recentUserTexts(request.messages).join("\n");
  const tools = gatherToolsForQuery(text, request.lastProductIds ?? [], {
    conversationBlob: blob,
  });
  const knowledgeNotes = await loadKnowledgeLinesForPrompt();
  const toolContext = formatToolBundleForPrompt(tools, { knowledgeNotes });

  try {
    const ai = await callInspectorLlm(request, toolContext, {
      signal: deps.signal,
    });
    await deps.onLlmUsage?.(ai.usage, ai.provider);
    await deps.onOpenAiUsage?.(ai.usage);

    const source = providerToSource(ai.provider);
    const policy = applyInspectorOutputPolicy({
      proposed: ai.reply,
      conversationBlob: blob,
      discovery: tools.discovery,
      lastProductIds: request.lastProductIds,
    });

    const result = withHandoff(
      {
        content: policy.content,
        productIds: policy.productIds.length > 0 ? policy.productIds : undefined,
        source,
        intent: decision.intent,
        usage: {
          sessionHash,
          source,
          intent: decision.intent,
          promptTokens: ai.usage.promptTokens,
          completionTokens: ai.usage.completionTokens,
          totalTokens: ai.usage.totalTokens,
          costUsdEstimate: ai.usage.costUsdEstimate,
          model: ai.usage.model,
        },
        weakTurnStreak,
      },
      text,
      policy.modelEscalate,
      policy.confidence ?? ai.reply.confidence
    );
    rememberWeakTurn({
      sessionHash,
      userText: text,
      result,
      allowProducts: tools.discovery.allowProducts,
      discoveryPhase: tools.discovery.phase,
      droppedSlugs: policy.droppedSlugs,
      unsellableSlugs: policy.unsellableSlugs,
    });
    return result;
  } catch (err) {
    await deps.onLlmFailure?.();
    await deps.onOpenAiFailure?.();
    console.error(
      JSON.stringify({
        event: "inspector_llm_fallback_local",
        reason: err instanceof Error ? err.message : "unknown",
      })
    );

    const fallback = adviseAsInspector(text, ctx);
    const result = withHandoff(
      {
        content: fallback.content,
        productIds: fallback.productIds,
        source: "fallback",
        intent: decision.intent,
        usage: {
          sessionHash,
          source: "fallback",
          intent: decision.intent,
        },
        weakTurnStreak,
      },
      text
    );
    rememberWeakTurn({
      sessionHash,
      userText: text,
      result,
      allowProducts: tools.discovery.allowProducts,
      discoveryPhase: tools.discovery.phase,
    });
    return result;
  }
}
