import "server-only";

/**
 * LLM providers for El Inspector / admin enrichment.
 *
 * - `AI_LLM_PROVIDER=auto` (default): use keys that exist. Groq first
 *   (fast consultative model), then Gemini, then OpenAI as failover.
 * - `AI_LLM_PROVIDER=groq` | `gemini` | `openai`: force a single provider.
 * - `AI_LLM_FALLBACK=0` disables failover when provider is `auto` (admin enrichment).
 * - Inspector chat: Gemini → Groq (see resolveInspectorLlmOrder).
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

/** Orden por defecto del Inspector: los dos proveedores gratuitos. */
export const DEFAULT_INSPECTOR_LLM_ORDER: readonly LlmProviderId[] = [
  "gemini",
  "groq",
];

function readInspectorOrder(): LlmProviderId[] {
  const raw = process.env.INSPECTOR_LLM_ORDER?.trim().toLowerCase();
  if (!raw) return [...DEFAULT_INSPECTOR_LLM_ORDER];
  const parsed = raw
    .split(/[\s,>→]+/)
    .filter((id): id is LlmProviderId =>
      (LLM_PROVIDER_IDS as readonly string[]).includes(id)
    );
  return parsed.length > 0 ? [...new Set(parsed)] : [...DEFAULT_INSPECTOR_LLM_ORDER];
}

/**
 * Inspector: Gemini como cerebro principal (razona mejor la necesidad del
 * cliente) y Groq como respaldo rápido; ambos en tier gratuito.
 * - `INSPECTOR_LLM_ORDER=gemini,groq` cambia el orden.
 * - OpenAI (pago) solo entra si está en ese orden o con INSPECTOR_LLM_FALLBACK=1.
 * - `AI_LLM_PROVIDER=<id>` fuerza un único proveedor.
 */
export function resolveInspectorLlmOrder(): LlmProviderId[] {
  const mode = readProviderMode();
  if (mode !== "auto") {
    return resolveLlmProviderOrder();
  }
  const available = new Set(configuredProviders());
  const order = readInspectorOrder().filter((id) => available.has(id));
  if (inspectorCloudFallbackEnabled()) {
    for (const id of configuredProviders()) {
      if (!order.includes(id)) order.push(id);
    }
  }
  return order;
}

export function inspectorHasCloudLlm(): boolean {
  return resolveInspectorLlmOrder().length > 0;
}

export function describeLlmConfig(): string {
  const order = resolveLlmProviderOrder();
  if (order.length === 0) return "none";
  return order.join("→");
}
