import { describe, expect, it } from "vitest";
import { isChatSessionId } from "@/modules/inspector/opsConversations.server";

describe("isChatSessionId", () => {
  it("accepts a UUID v4", () => {
    expect(isChatSessionId("3f1c0a6e-9b2d-4c11-8a77-0c1d2e3f4a5b")).toBe(true);
  });

  it("rejects junk and path traversal", () => {
    expect(isChatSessionId("not-a-uuid")).toBe(false);
    expect(isChatSessionId("../chat_sessions")).toBe(false);
    expect(isChatSessionId("")).toBe(false);
  });
});
