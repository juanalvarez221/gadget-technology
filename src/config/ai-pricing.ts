/**
 * Rough USD pricing per 1M tokens for cost estimates.
 * Sources: OpenAI / Google / Groq public list prices (approximate; update when rates change).
 *
 * Gemini free-tier (`GEMINI_COST_MODE=free`, default): estimates $0 so the daily
 * budget guard still protects paid spend. Set `GEMINI_COST_MODE=paid` when
 * billing is enabled on the Google project.
 *
 * Groq (`GROQ_COST_MODE=paid`, default): uses list prices. Set `GROQ_COST_MODE=free`
 * when running on Groq's free tier so the budget guard does not count those tokens.
 */

export interface ModelTokenPricing {
  inputPer1M: number;
  outputPer1M: number;
}

/** Default / known models used by El Inspector. */
export const AI_MODEL_PRICING: Record<string, ModelTokenPricing> = {
  "gpt-4o-mini": {
    inputPer1M: 0.15,
    outputPer1M: 0.6,
  },
  "gpt-4o": {
    inputPer1M: 2.5,
    outputPer1M: 10,
  },
  "gemini-2.0-flash": {
    inputPer1M: 0.1,
    outputPer1M: 0.4,
  },
  "gemini-2.5-flash": {
    inputPer1M: 0.15,
    outputPer1M: 0.6,
  },
  "gemini-2.5-pro": {
    inputPer1M: 1.25,
    outputPer1M: 10,
  },
  "openai/gpt-oss-20b": {
    inputPer1M: 0.075,
    outputPer1M: 0.3,
  },
  "openai/gpt-oss-120b": {
    inputPer1M: 0.15,
    outputPer1M: 0.6,
  },
  "llama-3.3-70b-versatile": {
    inputPer1M: 0.59,
    outputPer1M: 0.79,
  },
  "llama-3.1-8b-instant": {
    inputPer1M: 0.05,
    outputPer1M: 0.08,
  },
  "meta-llama/llama-4-scout-17b-16e-instruct": {
    inputPer1M: 0.11,
    outputPer1M: 0.34,
  },
  "meta-llama/llama-4-maverick-17b-128e-instruct": {
    inputPer1M: 0.2,
    outputPer1M: 0.6,
  },
};

function isGeminiModel(model: string): boolean {
  return model.trim().toLowerCase().startsWith("gemini");
}

function isGroqModel(model: string): boolean {
  const key = model.trim().toLowerCase();
  return (
    key.startsWith("llama") ||
    key.startsWith("meta-llama/") ||
    key.startsWith("openai/gpt-oss") ||
    key.startsWith("qwen/") ||
    key.startsWith("moonshotai/") ||
    key.startsWith("groq/")
  );
}

function geminiCostMode(): "free" | "paid" {
  const raw = (process.env.GEMINI_COST_MODE ?? "free").trim().toLowerCase();
  return raw === "paid" ? "paid" : "free";
}

function groqCostMode(): "free" | "paid" {
  const raw = (process.env.GROQ_COST_MODE ?? "paid").trim().toLowerCase();
  return raw === "free" ? "free" : "paid";
}

export function getModelPricing(model: string): ModelTokenPricing {
  const key = model.trim().toLowerCase();
  if (AI_MODEL_PRICING[key]) return AI_MODEL_PRICING[key]!;
  if (isGeminiModel(key)) {
    return AI_MODEL_PRICING["gemini-2.5-flash"]!;
  }
  if (isGroqModel(key)) {
    return AI_MODEL_PRICING["llama-3.3-70b-versatile"]!;
  }
  return AI_MODEL_PRICING["gpt-4o-mini"]!;
}

export function estimateTokenCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  if (isGeminiModel(model) && geminiCostMode() === "free") {
    return 0;
  }
  if (isGroqModel(model) && groqCostMode() === "free") {
    return 0;
  }
  const pricing = getModelPricing(model);
  const input = (Math.max(0, promptTokens) / 1_000_000) * pricing.inputPer1M;
  const output =
    (Math.max(0, completionTokens) / 1_000_000) * pricing.outputPer1M;
  return Number((input + output).toFixed(8));
}
