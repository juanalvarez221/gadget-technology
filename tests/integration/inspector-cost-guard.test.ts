import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Prove that rate-limit and budget guards block OpenAI (fetch) entirely.
 */
describe("inspector cost / rate guards (integration)", () => {
  beforeEach(() => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("OPENAI_API_KEY", "sk-test-not-real");
    vi.stubEnv("GEMINI_API_KEY", "");
    vi.stubEnv("GROQ_API_KEY", "");
    vi.stubEnv("AI_LLM_PROVIDER", "openai");
    vi.stubEnv("AI_DAILY_BUDGET_USD", "1");
    vi.stubEnv("RATE_LIMIT_INSPECTOR_PER_MINUTE", "2");
    vi.stubEnv("RATE_LIMIT_WINDOW_MS", "60000");
    vi.stubEnv("CATALOG_PROVIDER", "seed");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("CHAT_PERSISTENCE", "off");
    vi.stubEnv("AI_REQUIRE_SAME_ORIGIN", "0");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it(
    "does not call fetch when rate limited",
    async () => {
    vi.resetModules();
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    const { resetCostGuardForTests } = await import(
      "@/lib/ai/costGuard.server"
    );
    resetMemoryRateLimitForTests();
    resetCostGuardForTests();

    const fetchSpy = vi.spyOn(globalThis, "fetch").mockImplementation(async () =>
      new Response(
        JSON.stringify({
          choices: [{ message: { content: '{"content":"ok","productIds":[]}' } }],
          usage: { prompt_tokens: 1, completion_tokens: 1, total_tokens: 2 },
        }),
        { status: 200, headers: { "content-type": "application/json" } }
      )
    );

    const { POST } = await import("@/app/api/inspector/chat/route");
    const makeReq = () =>
      new Request("http://localhost/api/inspector/chat", {
        method: "POST",
        body: JSON.stringify({
          message: "xyzzy quantum waffle epistemology foil",
        }),
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "9.9.9.9",
        },
      });

    // Exhaust limit (2/min)
    await POST(makeReq());
    await POST(makeReq());
    fetchSpy.mockClear();

    const blocked = await POST(makeReq());
    expect(blocked.status).toBe(429);
    expect(blocked.headers.get("Retry-After")).toBeTruthy();
    expect(fetchSpy).not.toHaveBeenCalled();
    },
    20_000
  );

  it("does not call fetch when daily AI budget is exceeded", { timeout: 15_000 }, async () => {
    vi.resetModules();
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    const { resetCostGuardForTests, setMemorySpendForTests } = await import(
      "@/lib/ai/costGuard.server"
    );
    resetMemoryRateLimitForTests();
    resetCostGuardForTests();
    setMemorySpendForTests(5); // > AI_DAILY_BUDGET_USD=1

    const fetchSpy = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response("{}"));

    const { POST } = await import("@/app/api/inspector/chat/route");
    const res = await POST(
      new Request("http://localhost/api/inspector/chat", {
        method: "POST",
        body: JSON.stringify({
          message: "xyzzy quantum waffle epistemology foil",
        }),
        headers: {
          "content-type": "application/json",
          "x-forwarded-for": "8.8.8.8",
        },
      })
    );

    expect([402, 429]).toContain(res.status);
    expect(fetchSpy).not.toHaveBeenCalled();
    const body = await res.json();
    expect(body.error || body.content).toBeTruthy();
  });
});
