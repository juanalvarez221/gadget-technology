import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

describe("inspector rate limit (memory)", () => {
  beforeEach(async () => {
    vi.stubEnv("UPSTASH_REDIS_REST_URL", "");
    vi.stubEnv("UPSTASH_REDIS_REST_TOKEN", "");
    vi.stubEnv("RATE_LIMIT_INSPECTOR_PER_MINUTE", "3");
    vi.stubEnv("RATE_LIMIT_WINDOW_MS", "60000");
    vi.resetModules();
    const { resetMemoryRateLimitForTests } = await import(
      "@/lib/security/rateLimit.server"
    );
    resetMemoryRateLimitForTests();
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("allows requests under the limit", async () => {
    const { checkInspectorRateLimit } = await import(
      "@/lib/security/rateLimit.server"
    );
    const a = await checkInspectorRateLimit({ ip: "1.1.1.1" });
    const b = await checkInspectorRateLimit({ ip: "1.1.1.1" });
    expect(a.success).toBe(true);
    expect(b.success).toBe(true);
    expect(b.remaining).toBeLessThan(a.remaining);
    expect(a.backend).toBe("memory");
  });

  it("blocks when the limit is exceeded", async () => {
    const { checkInspectorRateLimit } = await import(
      "@/lib/security/rateLimit.server"
    );
    await checkInspectorRateLimit({ ip: "2.2.2.2" });
    await checkInspectorRateLimit({ ip: "2.2.2.2" });
    await checkInspectorRateLimit({ ip: "2.2.2.2" });
    const blocked = await checkInspectorRateLimit({ ip: "2.2.2.2" });
    expect(blocked.success).toBe(false);
    expect(blocked.remaining).toBe(0);
    expect(blocked.retryAfterSec).toBeGreaterThan(0);
    expect(blocked.limit).toBe(3);
  });

  it("isolates limits per IP", async () => {
    const { checkInspectorRateLimit } = await import(
      "@/lib/security/rateLimit.server"
    );
    await checkInspectorRateLimit({ ip: "3.3.3.3" });
    await checkInspectorRateLimit({ ip: "3.3.3.3" });
    await checkInspectorRateLimit({ ip: "3.3.3.3" });
    const other = await checkInspectorRateLimit({ ip: "4.4.4.4" });
    expect(other.success).toBe(true);
  });
});
