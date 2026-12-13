import { afterEach, describe, expect, it, vi } from "vitest";

describe("public API request guards", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("rejects inspector chat from a foreign Origin in production mode", async () => {
    vi.stubEnv("AI_REQUIRE_SAME_ORIGIN", "1");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gadget.example");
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
        body: JSON.stringify({ message: "hola" }),
        headers: {
          "content-type": "application/json",
          origin: "https://evil.example",
        },
      })
    );
    expect(res.status).toBe(403);
  });

  it("rejects oversized checkout payloads via Content-Length", async () => {
    vi.stubEnv("AI_REQUIRE_SAME_ORIGIN", "0");
    vi.stubEnv("CATALOG_PROVIDER", "seed");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("PAYMENTS_PROVIDER", "whatsapp");

    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    resetMemoryRateLimitForTests();

    const { POST } = await import("@/app/api/checkout/create/route");
    const res = await POST(
      new Request("http://localhost/api/checkout/create", {
        method: "POST",
        body: "{}",
        headers: {
          "content-type": "application/json",
          "content-length": String(500_000),
        },
      })
    );
    expect(res.status).toBe(413);
  });

  it("rejects analytics props that are too large", async () => {
    vi.stubEnv("AI_REQUIRE_SAME_ORIGIN", "0");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");

    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    resetMemoryRateLimitForTests();

    const { POST } = await import("@/app/api/analytics/events/route");
    const fat = "x".repeat(3000);
    const res = await POST(
      new Request("http://localhost/api/analytics/events", {
        method: "POST",
        body: JSON.stringify({
          events: [
            {
              kind: "product_view",
              session_key: "sess_abcdefghijklmnop",
              props: { note: fat },
            },
          ],
        }),
        headers: { "content-type": "application/json" },
      })
    );
    expect(res.status).toBe(400);
  });

  it("accepts analytics beacons without Origin when sec-fetch-site is same-origin", async () => {
    vi.stubEnv("AI_REQUIRE_SAME_ORIGIN", "1");
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://gadget.example");
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");

    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    resetMemoryRateLimitForTests();

    const { POST } = await import("@/app/api/analytics/events/route");
    const res = await POST(
      new Request("http://localhost/api/analytics/events", {
        method: "POST",
        body: JSON.stringify({
          events: [
            {
              kind: "page_view",
              session_key: "sess_abcdefghijklmnop",
              path: "/",
            },
          ],
        }),
        headers: {
          "content-type": "application/json",
          "sec-fetch-site": "same-origin",
        },
      })
    );
    expect(res.status).not.toBe(403);
  });
});
