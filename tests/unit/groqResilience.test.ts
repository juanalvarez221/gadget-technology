import { afterEach, describe, expect, it, vi } from "vitest";
import {
  groqCircuitSnapshot,
  isGroqCircuitOpen,
  isRetryableGroqError,
  recordGroqOutcome,
  resetGroqResilienceForTests,
  retryWithExponentialBackoff,
} from "@/lib/ai/groqResilience.server";

describe("groqResilience", () => {
  afterEach(() => {
    resetGroqResilienceForTests();
    vi.unstubAllEnvs();
  });

  it("retries retryable errors with exponential backoff then succeeds", async () => {
    vi.stubEnv("GROQ_RETRY_BASE_MS", "1");
    let attempts = 0;
    const result = await retryWithExponentialBackoff(async () => {
      attempts += 1;
      if (attempts < 3) throw new Error("Groq 429 rate limit");
      return "ok";
    });
    expect(result).toBe("ok");
    expect(attempts).toBe(3);
  });

  it("does not retry invalid API keys", async () => {
    let attempts = 0;
    await expect(
      retryWithExponentialBackoff(async () => {
        attempts += 1;
        throw new Error("Groq 401 invalid api key");
      })
    ).rejects.toThrow(/401/);
    expect(attempts).toBe(1);
    expect(isRetryableGroqError(new Error("Groq 401 invalid api key"))).toBe(
      false
    );
  });

  it("opens the circuit when the 5-minute error rate exceeds 15%", () => {
    vi.stubEnv("GROQ_CIRCUIT_MIN_SAMPLES", "8");
    vi.stubEnv("GROQ_CIRCUIT_ERROR_RATE", "0.15");
    for (let i = 0; i < 7; i += 1) recordGroqOutcome(false);
    recordGroqOutcome(true);
    expect(isGroqCircuitOpen()).toBe(true);
    const snap = groqCircuitSnapshot();
    expect(snap.rate).toBeGreaterThan(0.15);
    expect(snap.open).toBe(true);
  });
});
