/**
 * Inspector orchestrator: social intents local; advisory via Groq/Gemini/OpenAI with SMALL tool context.
 * Never injects the full catalog into the system prompt.
 * Escalates to WhatsApp handoff when policy says the AI cannot close the need.
 */
import { estimateTokenCostUsd } from "@/config/ai-pricing";
import { adviseAsInspector } from "@/lib/inspectorEngine";
import { catalogAls } from "@/lib/catalog/runtime";
import { getCatalogSnapshot } from "@/lib/catalog/snapshot.server";
import { requestedSpareKind } from "@/lib/inspectorCatalogFit";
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
import { questionNeedsWebLookup } from "@/modules/inspector/fichaCoverage";
import { resolveFocusedProduct } from "@/modules/inspector/focusedProduct";
import { buildInspectorWhatsAppUrl } from "@/modules/inspector/contact";
import { webGroundedProductQa } from "@/modules/inspector/webModelLookup.server";
import {
  appendHandoffNudge,
  evaluateHandoff,
  isWeakAdvisorTurn,
  labelForHandoffReason,
} from "@/modules/inspector/handoffPolicy";
import {
  SELL_REFURBISHED,
  wantsRefurbishedEquipment,
} from "@/lib/catalog/commercePolicy";
import {
  formatToolBundleForPrompt,
  gatherToolsForQuery,
} from "@/modules/inspector/tools";
import { inferConversationSlots } from "@/modules/inspector/conversationSlots";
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
  /** Gemini marca las partes de razonamiento interno; nunca van al cliente. */
  thought?: boolean;
}

interface GeminiGenerateResponse {
  candidates?: Array<{
    content?: { parts?: GeminiPart[] };
    finishReason?: string;
  }>;
  usageMetadata?: {
    promptTokenCount?: number;
    candidatesTokenCount?: number;
    thoughtsTokenCount?: number;
    totalTokenCount?: number;
  };
  modelVersion?: string;
}

/** Modelo por defecto: rápido, buen razonamiento y disponible en el tier gratuito. */
export const DEFAULT_GEMINI_MODEL = "gemini-3.5-flash";

/** Contrato de salida forzado en Gemini (structured output): sin JSON roto. */
const INSPECTOR_GEMINI_SCHEMA = {
  type: "OBJECT",
  properties: {
    content: { type: "STRING" },
    productIds: { type: "ARRAY", items: { type: "STRING" } },
    escalate: { type: "BOOLEAN" },
    confidence: { type: "NUMBER" },
    handoffReason: { type: "STRING", nullable: true },
  },
  required: ["content", "productIds"],
  propertyOrdering: [
    "content",
    "productIds",
    "escalate",
    "confidence",
    "handoffReason",
  ],
} as const;

type GeminiThinkingLevel = "minimal" | "low" | "medium" | "high";

/**
 * Nivel de razonamiento interno. `minimal` (~8 s) da asesoría sólida;
 * `low`/`medium` piensan más a costa de latencia. Gemini 2.x usa presupuesto
 * de tokens en vez de niveles.
 */
function geminiThinkingConfig(model: string): Record<string, unknown> | null {
  const raw = (process.env.GEMINI_THINKING_LEVEL ?? "minimal").trim().toLowerCase();
  if (raw === "off" || raw === "none" || raw === "default") return null;
  const level: GeminiThinkingLevel =
    raw === "low" || raw === "medium" || raw === "high" ? raw : "minimal";
  if (/^gemini-2\./.test(model)) {
    const budget = { minimal: 0, low: 512, medium: 2048, high: 8192 }[level];
    return { thinkingBudget: budget };
  }
  return { thinkingLevel: level };
}

function geminiTemperature(model: string): number | undefined {
  const raw = process.env.GEMINI_TEMPERATURE?.trim();
  if (raw) {
    const n = Number(raw);
    if (Number.isFinite(n) && n >= 0 && n <= 2) return n;
  }
  // Gemini 3+ está calibrado para su temperatura por defecto; bajarla degrada.
  return /^gemini-2\./.test(model) ? 0.3 : undefined;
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

/** @deprecated Prefer LlmCallResult. kept for spies / older imports. */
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
      model: process.env.GROQ_MODEL?.trim() || "openai/gpt-oss-20b",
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

const DEFAULT_GEMINI_FALLBACK_MODEL = "gemini-flash-lite-latest";
const GEMINI_RETRYABLE_STATUS = new Set([429, 500, 503]);

/** `GEMINI_FALLBACK_MODEL=off` desactiva el reintento dentro de Gemini. */
function resolveGeminiFallbackModel(primary: string): string | null {
  const raw = process.env.GEMINI_FALLBACK_MODEL?.trim();
  if (raw && /^(off|none|0|false)$/i.test(raw)) return null;
  const fallback = raw || DEFAULT_GEMINI_FALLBACK_MODEL;
  return fallback === primary ? null : fallback;
}

/**
 * Tras un 429/503 el modelo principal se salta hasta que Google indique
 * (retryDelay), para no sumar un viaje fallido a cada mensaje del día.
 */
const geminiCooldownUntil = new Map<string, number>();
const GEMINI_MAX_COOLDOWN_MS = 6 * 60 * 60 * 1000;

function geminiCooldownMs(status: number, errText: string): number {
  const delay = /"retryDelay"\s*:\s*"(\d+)(?:\.\d+)?s"/.exec(errText);
  if (delay) return Math.min(Number(delay[1]) * 1000, GEMINI_MAX_COOLDOWN_MS);
  return status === 429 ? 10 * 60 * 1000 : 60 * 1000;
}

function isGeminiCoolingDown(model: string): boolean {
  const until = geminiCooldownUntil.get(model);
  if (!until) return false;
  if (Date.now() < until) return true;
  geminiCooldownUntil.delete(model);
  return false;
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

  const model = process.env.GEMINI_MODEL?.trim() || DEFAULT_GEMINI_MODEL;
  const maxTokens = readPositiveInt("GEMINI_MAX_TOKENS", 2048);
  const timeoutMs = readPositiveInt("GEMINI_TIMEOUT_MS", 25_000);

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

  const systemText = buildInspectorSystemPrompt(
    toolContext,
    request.lastProductIds,
    inferClientPersona(conversationBlobFrom(request.messages))
  );

  const post = (target: string, thinking: Record<string, unknown> | null) => {
    const temperature = geminiTemperature(target);
    return fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(target)}:generateContent`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-goog-api-key": apiKey,
        },
        signal: controller.signal,
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemText }] },
          contents,
          generationConfig: {
            ...(temperature === undefined ? {} : { temperature }),
            maxOutputTokens: maxTokens,
            responseMimeType: "application/json",
            responseSchema: INSPECTOR_GEMINI_SCHEMA,
            ...(thinking ? { thinkingConfig: thinking } : {}),
          },
        }),
      }
    );
  };

  const attempt = async (target: string): Promise<Response> => {
    const thinking = geminiThinkingConfig(target);
    const res = await post(target, thinking);
    if (res.ok || res.status !== 400 || !thinking) return res;
    const errText = await res.text().catch(() => "");
    // Cada familia acepta niveles distintos: reintento sin forzar razonamiento.
    if (/thinking/i.test(errText)) return post(target, null);
    throw new Error(`Gemini 400: ${errText.slice(0, 240)}`);
  };

  try {
    // Modelo saturado (503) o cuota del free tier agotada (429; 3.5 Flash
    // gratis = 20 pedidos/día): cada modelo tiene su propio cupo, así que el
    // ligero responde sin salir de Gemini.
    const fallbackModel = resolveGeminiFallbackModel(model);
    const skipPrimary = fallbackModel !== null && isGeminiCoolingDown(model);
    let usedModel = skipPrimary && fallbackModel ? fallbackModel : model;
    let res = await attempt(usedModel);

    if (
      !res.ok &&
      !skipPrimary &&
      fallbackModel &&
      GEMINI_RETRYABLE_STATUS.has(res.status)
    ) {
      const errText = await res.text().catch(() => "");
      const cooldownMs = geminiCooldownMs(res.status, errText);
      geminiCooldownUntil.set(model, Date.now() + cooldownMs);
      console.warn(
        `[inspector] gemini ${model} ${res.status}; usando ${fallbackModel} por ${Math.round(cooldownMs / 60_000)} min`
      );
      usedModel = fallbackModel;
      res = await attempt(fallbackModel);
    }

    if (!res.ok) {
      const errText = await res.text().catch(() => "");
      throw new Error(`Gemini ${res.status}: ${errText.slice(0, 240)}`);
    }

    const data = (await res.json()) as GeminiGenerateResponse;
    const candidate = data.candidates?.[0];
    if (candidate?.finishReason && candidate.finishReason !== "STOP") {
      // MAX_TOKENS / SAFETY / RECITATION: JSON incompleto o bloqueado → siguiente proveedor.
      throw new Error(`Gemini finishReason ${candidate.finishReason}`);
    }
    const raw = candidate?.content?.parts
      ?.filter((p) => !p.thought)
      .map((p) => p.text ?? "")
      .join("")
      .trim();
    if (!raw) {
      throw new Error("Gemini no devolvió contenido");
    }

    const promptTokens = data.usageMetadata?.promptTokenCount ?? 0;
    const completionTokens =
      (data.usageMetadata?.candidatesTokenCount ?? 0) +
      (data.usageMetadata?.thoughtsTokenCount ?? 0);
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
          usedModel,
          promptTokens,
          completionTokens
        ),
        model: data.modelVersion || usedModel,
      },
    };
  } finally {
    clearTimeout(timeout);
    options.signal?.removeEventListener("abort", onOuterAbort);
  }
}

/**
 * Recorre los proveedores en orden (por defecto Gemini → Groq). Groq conserva
 * reintentos + circuit breaker; si todos fallan, el caller usa el motor local.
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

const REFURBISHED_HANDOFF_CONTENT = [
  "De momento no vendemos equipos de segunda ni reacondicionados en la web: el catálogo online es solo nuevo.",
  "Si buscás 2da, el equipo te atiende por WhatsApp. Tocá el botón verde: el mensaje ya va diciendo que venís desde la web buscando un equipo de segunda.",
].join("\n\n");

function withHandoff(
  base: InspectorOrchestratorResult,
  userText: string,
  opts?: {
    modelEscalate?: boolean;
    confidence?: number;
    allowProducts?: boolean;
    discoveryPhase?: string;
    catalogCandidateCount?: number;
  }
): InspectorOrchestratorResult {
  const weakBase = base.weakTurnStreak ?? 0;
  const weakNext = isWeakAdvisorTurn({
    productIds: base.productIds,
    source: base.source,
    content: base.content,
    allowProducts: opts?.allowProducts,
    discoveryPhase: opts?.discoveryPhase,
  })
    ? weakBase + 1
    : 0;

  const decision = evaluateHandoff({
    userText,
    replyContent: base.content,
    productIds: base.productIds,
    source: base.source,
    modelEscalate: opts?.modelEscalate,
    confidence: opts?.confidence,
    weakTurnStreak: weakNext,
    allowProducts: opts?.allowProducts,
    catalogCandidateCount: opts?.catalogCandidateCount,
  });

  if (!decision.escalate || !decision.reason) {
    return { ...base, weakTurnStreak: weakNext, confidence: opts?.confidence };
  }

  if (decision.reason === "refurbished_paused") {
    return {
      ...base,
      content: REFURBISHED_HANDOFF_CONTENT,
      productIds: [],
      handoff: {
        channel: "whatsapp",
        reason: decision.reason,
        label: decision.label,
      },
      weakTurnStreak: 0,
      confidence: opts?.confidence,
    };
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
    confidence: opts?.confidence,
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
  isCorrection?: boolean;
  lockedCategory?: string | null;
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
    isCorrection: input.isCorrection,
    lockedCategory: input.lockedCategory,
  });
}

async function tryWebGroundedFocusedTurn(input: {
  request: InspectorOrchestratorRequest;
  text: string;
  ctx: { lastProductIds?: string[]; recentUserTexts?: string[] };
  allowLlm: boolean;
  sessionHash: string;
  weakTurnStreak: number;
  deps: OrchestratorDeps;
}): Promise<InspectorOrchestratorResult | null> {
  if (!process.env.BRAVE_SEARCH_API_KEY?.trim()) return null;
  if (requestedSpareKind(input.text)) return null;

  const blob = (input.ctx.recentUserTexts ?? []).join("\n");
  const focused = resolveFocusedProduct({
    latestUserText: input.text,
    conversationBlob: blob,
    lastProductIds: input.ctx.lastProductIds,
  });
  if (!focused) return null;
  if (!questionNeedsWebLookup(focused, input.text)) return null;

  const waUrl = buildInspectorWhatsAppUrl({
    userTexts: [...(input.ctx.recentUserTexts ?? []), input.text],
    productNames: [focused.name],
    reasonLabel: "Consulta de ficha desde el Inspector",
  });

  const web = await webGroundedProductQa({
    product: focused,
    question: input.text,
    waUrl,
  });

  const providers = resolveInspectorLlmOrder();
  if (input.allowLlm && providers.length > 0 && web.hits.length > 0) {
    try {
      const tools = gatherToolsForQuery(input.text, input.ctx.lastProductIds ?? [], {
        conversationBlob: blob,
        latestUserText: input.text,
      });
      const knowledgeNotes = await loadKnowledgeLinesForPrompt();
      const toolContext = formatToolBundleForPrompt(tools, {
        knowledgeNotes,
        webLookupNotes: web.promptNotes,
      });
      const ai = await callInspectorLlm(input.request, toolContext, {
        signal: input.deps.signal,
      });
      await input.deps.onLlmUsage?.(ai.usage, ai.provider);
      await input.deps.onOpenAiUsage?.(ai.usage);
      const policy = applyInspectorOutputPolicy({
        proposed: ai.reply,
        conversationBlob: blob,
        discovery: tools.discovery,
        lastProductIds: [focused.slug],
      });
      const source = providerToSource(ai.provider);
      const result = withHandoff(
        {
          content: policy.content,
          productIds:
            policy.productIds.length > 0 ? policy.productIds : [focused.slug],
          source,
          intent: "product",
          usage: {
            sessionHash: input.sessionHash,
            source,
            intent: "product",
            promptTokens: ai.usage.promptTokens,
            completionTokens: ai.usage.completionTokens,
            totalTokens: ai.usage.totalTokens,
            costUsdEstimate: ai.usage.costUsdEstimate,
            model: ai.usage.model,
          },
          weakTurnStreak: input.weakTurnStreak,
        },
        input.text,
        {
          allowProducts: true,
          discoveryPhase: tools.discovery.phase,
          catalogCandidateCount: tools.products.length,
        }
      );
      rememberWeakTurn({
        sessionHash: input.sessionHash,
        userText: input.text,
        result,
        allowProducts: true,
        discoveryPhase: tools.discovery.phase,
        lockedCategory: tools.discovery.lockedCategory,
      });
      return result;
    } catch (err) {
      console.error(
        "[inspector] web lookup LLM failed:",
        err instanceof Error ? err.message : err
      );
      await input.deps.onLlmFailure?.();
      await input.deps.onOpenAiFailure?.();
    }
  }

  const result = withHandoff(
    {
      content: web.content,
      productIds: [focused.slug],
      source: "deterministic",
      intent: "product",
      usage: {
        sessionHash: input.sessionHash,
        source: "deterministic",
        intent: "product",
      },
      weakTurnStreak: input.weakTurnStreak,
    },
    input.text,
    { allowProducts: true, discoveryPhase: "product_qa", catalogCandidateCount: 1 }
  );
  rememberWeakTurn({
    sessionHash: input.sessionHash,
    userText: input.text,
    result,
    allowProducts: true,
    discoveryPhase: "product_qa",
  });
  return result;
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

  // 2da / reacondicionado pausado → WhatsApp con contexto, sin gastar LLM.
  if (!SELL_REFURBISHED && wantsRefurbishedEquipment(text)) {
    const reason = "refurbished_paused" as const;
    return {
      content: REFURBISHED_HANDOFF_CONTENT,
      productIds: [],
      source: "deterministic",
      intent: "contact",
      handoff: {
        channel: "whatsapp",
        reason,
        label: labelForHandoffReason(reason),
      },
      weakTurnStreak: 0,
      usage: {
        sessionHash,
        source: "deterministic",
        intent: "contact",
      },
    };
  }

  const decision = routeInspectorQuery(text, ctx);

  if (decision.mode === "deterministic") {
    const webTurn = await tryWebGroundedFocusedTurn({
      request,
      text,
      ctx,
      allowLlm,
      sessionHash,
      weakTurnStreak,
      deps,
    });
    if (webTurn) return webTurn;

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
    const earlyTools = gatherToolsForQuery(text, request.lastProductIds ?? [], {
      conversationBlob: recentUserTexts(request.messages).join("\n"),
      latestUserText: text,
    });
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
      text,
      {
        allowProducts: earlyTools.discovery.allowProducts,
        discoveryPhase: earlyTools.discovery.phase,
        catalogCandidateCount: earlyTools.products.length,
      }
    );
    rememberWeakTurn({
      sessionHash,
      userText: text,
      result,
      allowProducts: earlyTools.discovery.allowProducts,
      discoveryPhase: earlyTools.discovery.phase,
      isCorrection: earlyTools.discovery.slots.isCorrection,
      lockedCategory: earlyTools.discovery.lockedCategory,
    });
    return result;
  }

  const blob = recentUserTexts(request.messages).join("\n");
  const effectiveLastIds =
    inferConversationSlots(blob, text, {
      lastProductIds: request.lastProductIds,
    }).clearProductAnchors
      ? []
      : (request.lastProductIds ?? []);
  const tools = gatherToolsForQuery(text, effectiveLastIds, {
    conversationBlob: blob,
    latestUserText: text,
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
      lastProductIds: effectiveLastIds,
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
      {
        modelEscalate: policy.modelEscalate,
        confidence: policy.confidence ?? ai.reply.confidence,
        allowProducts: tools.discovery.allowProducts,
        discoveryPhase: tools.discovery.phase,
        catalogCandidateCount: tools.products.length,
      }
    );
    rememberWeakTurn({
      sessionHash,
      userText: text,
      result,
      allowProducts: tools.discovery.allowProducts,
      discoveryPhase: tools.discovery.phase,
      droppedSlugs: policy.droppedSlugs,
      unsellableSlugs: policy.unsellableSlugs,
      isCorrection: tools.discovery.slots.isCorrection,
      lockedCategory: tools.discovery.lockedCategory,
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
      text,
      {
        allowProducts: tools.discovery.allowProducts,
        discoveryPhase: tools.discovery.phase,
        catalogCandidateCount: tools.products.length,
      }
    );
    rememberWeakTurn({
      sessionHash,
      userText: text,
      result,
      allowProducts: tools.discovery.allowProducts,
      discoveryPhase: tools.discovery.phase,
      isCorrection: tools.discovery.slots.isCorrection,
      lockedCategory: tools.discovery.lockedCategory,
    });
    return result;
  }
}
