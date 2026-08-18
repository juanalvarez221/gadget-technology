import { afterEach, describe, expect, it, vi } from "vitest";
import {
  describeLlmConfig,
  isAnyLlmConfigured,
  resolveInspectorLlmOrder,
  resolveLlmProviderOrder,
} from "@/lib/ai/llmProviders.server";

describe("resolveLlmProviderOrder", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("puts Groq first in auto when its key exists", () => {
    vi.stubEnv("AI_LLM_PROVIDER", "auto");
    vi.stubEnv("GROQ_API_KEY", "gsk_test");
    vi.stubEnv("GEMINI_API_KEY", "AIza-test");
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    expect(resolveLlmProviderOrder()).toEqual(["groq", "gemini", "openai"]);
    expect(describeLlmConfig()).toBe("groq→gemini→openai");
  });

  it("keeps Inspector on Groq only unless INSPECTOR_LLM_FALLBACK is on", () => {
    vi.stubEnv("AI_LLM_PROVIDER", "auto");
    vi.stubEnv("INSPECTOR_LLM_FALLBACK", "");
    vi.stubEnv("GROQ_API_KEY", "gsk_test");
    vi.stubEnv("GEMINI_API_KEY", "AIza-test");
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    expect(resolveInspectorLlmOrder()).toEqual(["groq"]);
  });

  it("can force Groq only", () => {
    vi.stubEnv("AI_LLM_PROVIDER", "groq");
    vi.stubEnv("GROQ_API_KEY", "gsk_test");
    vi.stubEnv("OPENAI_API_KEY", "sk-test");
    expect(resolveLlmProviderOrder()).toEqual(["groq"]);
  });

  it("returns empty when no keys are set", () => {
    vi.stubEnv("AI_LLM_PROVIDER", "auto");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("OPENAI_API_KEY", "");
    expect(isAnyLlmConfigured()).toBe(false);
    expect(resolveLlmProviderOrder()).toEqual([]);
  });
});
