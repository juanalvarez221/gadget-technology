import { afterEach, describe, expect, it, vi } from "vitest";

describe("POST /api/inspector/chat", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("returns 400 for invalid JSON", { timeout: 15_000 }, async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    const { resetCostGuardForTests } = await import(
      "@/lib/ai/costGuard.server"
    );
    resetMemoryRateLimitForTests();
    resetCostGuardForTests();

    const { POST } = await import("@/app/api/inspector/chat/route");
    const res = await POST(
      new Request("http://localhost/api/inspector/chat", {
        method: "POST",
        body: "{not-json",
        headers: { "content-type": "application/json" },
      })
    );
    expect(res.status).toBe(400);
    const body = await res.json();
    expect(body.error).toMatch(/JSON/i);
  });

  it("returns 400 when message is missing", { timeout: 15_000 }, async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    const { resetCostGuardForTests } = await import(
      "@/lib/ai/costGuard.server"
    );
    resetMemoryRateLimitForTests();
    resetCostGuardForTests();

    const { POST } = await import("@/app/api/inspector/chat/route");
    const res = await POST(
      new Request("http://localhost/api/inspector/chat", {
        method: "POST",
        body: JSON.stringify({ messages: [] }),
        headers: { "content-type": "application/json" },
      })
    );
    expect(res.status).toBe(400);
  });

  it("uses local engine without OPENAI_API_KEY and without calling fetch", { timeout: 15_000 }, async () => {
    vi.stubEnv("OPENAI_API_KEY", "");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    const { resetCostGuardForTests } = await import(
      "@/lib/ai/costGuard.server"
    );
    resetMemoryRateLimitForTests();
    resetCostGuardForTests();

    const fetchSpy = vi.spyOn(globalThis, "fetch");
    const { POST } = await import("@/app/api/inspector/chat/route");
    const res = await POST(
      new Request("http://localhost/api/inspector/chat", {
        method: "POST",
        body: JSON.stringify({
          message: "Busco un portátil para oficina por 2 millones",
        }),
        headers: { "content-type": "application/json" },
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    // Without LLM keys, budget intents stay on the local engine (no fetch).
    expect(["deterministic", "fallback"]).toContain(body.source);
    expect(typeof body.content).toBe("string");
    expect(body.content.length).toBeGreaterThan(0);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("falls back when OpenAI fetch fails even if a key is present", { timeout: 15_000 }, async () => {
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("AI_LLM_PROVIDER", "openai");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    const { resetCostGuardForTests } = await import(
      "@/lib/ai/costGuard.server"
    );
    resetMemoryRateLimitForTests();
    resetCostGuardForTests();

    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("network down"));
    const { POST } = await import("@/app/api/inspector/chat/route");
    // Ambiguous utterance → llm intent → OpenAI path → local fallback on error.
    const res = await POST(
      new Request("http://localhost/api/inspector/chat", {
        method: "POST",
        body: JSON.stringify({
          message: "xyzzy quantum waffle epistemology foil",
        }),
        headers: { "content-type": "application/json" },
      })
    );
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(body.source).toBe("fallback");
  });
});
