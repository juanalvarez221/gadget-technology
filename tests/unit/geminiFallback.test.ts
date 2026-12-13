import { afterEach, describe, expect, it, vi } from "vitest";
import { callInspectorGemini } from "@/modules/inspector/orchestrator";

const request = {
  messages: [{ role: "user" as const, content: "Busco un portátil para la U" }],
};

function ok(modelVersion: string) {
  return new Response(
    JSON.stringify({
      candidates: [
        {
          finishReason: "STOP",
          content: {
            parts: [{ text: JSON.stringify({ content: "Hola", productIds: [] }) }],
          },
        },
      ],
      modelVersion,
    }),
    { status: 200 }
  );
}

function quotaExceeded() {
  return new Response(
    JSON.stringify({
      error: {
        code: 429,
        details: [{ "@type": "type.googleapis.com/google.rpc.RetryInfo", retryDelay: "3600s" }],
      },
    }),
    { status: 429 }
  );
}

function modelOf(call: unknown[]): string {
  return /models\/([^:]+):/.exec(String(call[0]))?.[1] ?? "";
}

describe("callInspectorGemini fallback", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("answers with the lite model on 429 and skips the primary while cooling down", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIza-test");
    vi.stubEnv("GEMINI_MODEL", "primary-test-a");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "lite-test-a");
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(quotaExceeded())
      .mockResolvedValueOnce(ok("lite-test-a"))
      .mockResolvedValueOnce(ok("lite-test-a"));
    vi.stubGlobal("fetch", fetchMock);

    const first = await callInspectorGemini(request, "");
    expect(first.provider).toBe("gemini");
    expect(first.usage.model).toBe("lite-test-a");
    expect(fetchMock.mock.calls.map(modelOf)).toEqual(["primary-test-a", "lite-test-a"]);

    await callInspectorGemini(request, "");
    expect(fetchMock.mock.calls.map(modelOf)[2]).toBe("lite-test-a");
  });

  it("surfaces the error when the fallback is disabled", async () => {
    vi.stubEnv("GEMINI_API_KEY", "AIza-test");
    vi.stubEnv("GEMINI_MODEL", "primary-test-b");
    vi.stubEnv("GEMINI_FALLBACK_MODEL", "off");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValueOnce(quotaExceeded()));

    await expect(callInspectorGemini(request, "")).rejects.toThrow(/Gemini 429/);
  });
});
