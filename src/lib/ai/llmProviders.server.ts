import "server-only";

/**
 * LLM providers for El Inspector / admin enrichment.
 *
 * - `AI_LLM_PROVIDER=auto` (default): use keys that exist — Groq first
 *   (fast consultative model), then Gemini, then OpenAI as failover.
 * - `AI_LLM_PROVIDER=groq` | `gemini` | `openai`: force a single provider.
 * - `AI_LLM_FALLBACK=0` disables failover when provider is `auto` (admin enrichment).
 * - Inspector chat uses Groq only unless `INSPECTOR_LLM_FALLBACK=1`.
 */

export type LlmProviderId = "groq" | "gemini" | "openai";

export const LLM_PROVIDER_IDS: readonly LlmProviderId[] = [
  "groq",
  "gemini",
  "openai",
];

export function hasGroqKey(): boolean {
  return Boolean(process.env.GROQ_API_KEY?.trim());
}

export function hasOpenAiKey(): boolean {
  return Boolean(process.env.OPENAI_API_KEY?.trim());
}

export function hasGeminiKey(): boolean {
  return Boolean(process.env.GEMINI_API_KEY?.trim());
}

export function isAnyLlmConfigured(): boolean {
  return hasGroqKey() || hasOpenAiKey() || hasGeminiKey();
}

function readProviderMode(): "auto" | LlmProviderId {
  const raw = (process.env.AI_LLM_PROVIDER ?? "auto").trim().toLowerCase();
  if (raw === "openai" || raw === "gemini" || raw === "groq") return raw;
  return "auto";
}

function fallbackEnabled(): boolean {
  const raw = process.env.AI_LLM_FALLBACK?.trim().toLowerCase();
  if (!raw) return true;
  return !(raw === "0" || raw === "false" || raw === "off" || raw === "no");
}

function configuredProviders(): LlmProviderId[] {
  const order: LlmProviderId[] = [];
  if (hasGroqKey()) order.push("groq");
  if (hasGeminiKey()) order.push("gemini");
  if (hasOpenAiKey()) order.push("openai");
  return order;
}

/** Ordered list of providers to try for this process. Empty if none configured. */
export function resolveLlmProviderOrder(): LlmProviderId[] {
  const mode = readProviderMode();
  const available = configuredProviders();

  if (mode !== "auto") {
    return available.includes(mode) ? [mode] : [];
  }

  if (!fallbackEnabled() && available.length > 1) {
    return [available[0]!];
  }
  return available;
}

function inspectorCloudFallbackEnabled(): boolean {
  const raw = process.env.INSPECTOR_LLM_FALLBACK?.trim().toLowerCase();
  if (!raw) return false;
  return !(raw === "0" || raw === "false" || raw === "off" || raw === "no");
}

/**
 * Inspector path: Groq is the primary cloud brain.
 * Gemini/OpenAI only if INSPECTOR_LLM_FALLBACK=1 or the operator forced a provider.
 */
export function resolveInspectorLlmOrder(): LlmProviderId[] {
  const mode = readProviderMode();
  if (mode !== "auto") {
    return resolveLlmProviderOrder();
  }
  if (hasGroqKey()) {
    return inspectorCloudFallbackEnabled()
      ? resolveLlmProviderOrder()
      : ["groq"];
  }
  return inspectorCloudFallbackEnabled() ? resolveLlmProviderOrder() : [];
}

export function inspectorHasCloudLlm(): boolean {
  return resolveInspectorLlmOrder().length > 0;
}

export function describeLlmConfig(): string {
  const order = resolveLlmProviderOrder();
  if (order.length === 0) return "none";
  return order.join("→");
}
