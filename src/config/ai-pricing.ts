/**
 * Rough USD pricing per 1M tokens for cost estimates.
 * Source: OpenAI public list prices (approximate; update when rates change).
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
};

export function getModelPricing(model: string): ModelTokenPricing {
  const key = model.trim().toLowerCase();
  return AI_MODEL_PRICING[key] ?? AI_MODEL_PRICING["gpt-4o-mini"];
}

export function estimateTokenCostUsd(
  model: string,
  promptTokens: number,
  completionTokens: number
): number {
  const pricing = getModelPricing(model);
  const input = (Math.max(0, promptTokens) / 1_000_000) * pricing.inputPer1M;
  const output =
    (Math.max(0, completionTokens) / 1_000_000) * pricing.outputPer1M;
  return Number((input + output).toFixed(8));
}
