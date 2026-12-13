import { afterEach, describe, expect, it, vi } from "vitest";
import {
  MAX_STORED_CONTENT_CHARS,
  chatSessionCookieOptions,
  createChatSessionToken,
  hashChatSessionToken,
  isChatPersistenceEnabled,
  mergeConversationMemory,
  readChatSessionToken,
  trimStoredContent,
} from "@/modules/inspector/chatPersistence.server";

function requestWithCookie(cookie: string) {
  return new Request("http://localhost/api/inspector/chat", {
    headers: { cookie },
  });
}

describe("session tokens", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("mints opaque, unguessable, url-safe tokens", () => {
    const a = createChatSessionToken();
    const b = createChatSessionToken();
    expect(a).not.toBe(b);
    expect(a).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(a.length).toBeGreaterThanOrEqual(32);
  });

  it("stores only the hash, never the raw token", () => {
    const token = createChatSessionToken();
    const hash = hashChatSessionToken(token);
    expect(hash).toHaveLength(64);
    expect(hash).not.toContain(token);
    expect(hashChatSessionToken(token)).toBe(hash);
  });

  it("reads the token from the cookie header", () => {
    const token = createChatSessionToken();
    expect(readChatSessionToken(requestWithCookie(`inspector_sid=${token}`))).toBe(
      token
    );
    expect(
      readChatSessionToken(requestWithCookie(`other=1; inspector_sid=${token}; x=2`))
    ).toBe(token);
  });

  it("ignores absent or malformed cookies", () => {
    expect(readChatSessionToken(requestWithCookie("other=1"))).toBeUndefined();
    expect(
      readChatSessionToken(requestWithCookie("inspector_sid=short"))
    ).toBeUndefined();
    expect(
      readChatSessionToken(requestWithCookie("inspector_sid=abc';DROP TABLE--"))
    ).toBeUndefined();
  });

  it("marks the cookie HttpOnly and same-site", () => {
    const options = chatSessionCookieOptions();
    expect(options.httpOnly).toBe(true);
    expect(options.sameSite).toBe("lax");
    expect(options.path).toBe("/");
    expect(options.maxAge).toBeGreaterThan(0);
  });
});

describe("trimStoredContent", () => {
  it("collapses whitespace and caps the stored length", () => {
    expect(trimStoredContent("  hola   mundo \n ")).toBe("hola mundo");
    const long = "a".repeat(MAX_STORED_CONTENT_CHARS + 500);
    const trimmed = trimStoredContent(long);
    expect(trimmed).toHaveLength(MAX_STORED_CONTENT_CHARS);
    expect(trimmed.endsWith("…")).toBe(true);
  });
});

describe("mergeConversationMemory", () => {
  const stored = [
    { role: "user" as const, content: "busco un portátil" },
    { role: "advisor" as const, content: "¿para qué uso?" },
  ];

  it("uses stored memory when the browser only sends the new message", () => {
    const merged = mergeConversationMemory(stored, [
      { role: "user", content: "para diseño" },
    ]);
    expect(merged.map((m) => m.content)).toEqual([
      "busco un portátil",
      "¿para qué uso?",
      "para diseño",
    ]);
  });

  it("prefers the client history when it carries its own context", () => {
    const incoming = [
      { role: "user" as const, content: "hola" },
      { role: "advisor" as const, content: "contame" },
      { role: "user" as const, content: "un monitor" },
    ];
    expect(mergeConversationMemory(stored, incoming)).toEqual(incoming);
  });

  it("caps the window so prompts stay economic", () => {
    const long = Array.from({ length: 30 }, (_, i) => ({
      role: "user" as const,
      content: `m${i}`,
    }));
    const merged = mergeConversationMemory([], long, 4);
    expect(merged).toHaveLength(4);
    expect(merged[merged.length - 1].content).toBe("m29");
  });

  it("returns stored memory when nothing new arrives", () => {
    expect(mergeConversationMemory(stored, [], 8)).toEqual(stored);
  });
});

describe("isChatPersistenceEnabled", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is off without DATABASE_URL", () => {
    vi.stubEnv("DATABASE_URL", "");
    expect(isChatPersistenceEnabled()).toBe(false);
  });

  it("can be disabled explicitly even with DATABASE_URL configured", () => {
    vi.stubEnv("DATABASE_URL", "postgresql://gadget:gadget@127.0.0.1:5432/gadget");
    vi.stubEnv("CHAT_PERSISTENCE", "off");
    expect(isChatPersistenceEnabled()).toBe(false);

    vi.stubEnv("CHAT_PERSISTENCE", "auto");
    expect(isChatPersistenceEnabled()).toBe(true);
  });
});

describe("isChatIdleExpiredForUser", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it("expires after the configured idle window", async () => {
    vi.stubEnv("CHAT_USER_IDLE_HOURS", "6");
    vi.resetModules();
    const { isChatIdleExpiredForUser } = await import(
      "@/modules/inspector/chatPersistence.server"
    );
    const now = Date.parse("2026-08-21T18:00:00.000Z");
    expect(
      isChatIdleExpiredForUser("2026-08-21T10:00:00.000Z", now)
    ).toBe(true);
    expect(
      isChatIdleExpiredForUser("2026-08-21T15:00:00.000Z", now)
    ).toBe(false);
  });

  it("does not expire when idle hours are 0", async () => {
    vi.stubEnv("CHAT_USER_IDLE_HOURS", "0");
    vi.resetModules();
    const { isChatIdleExpiredForUser } = await import(
      "@/modules/inspector/chatPersistence.server"
    );
    const now = Date.parse("2026-08-21T18:00:00.000Z");
    expect(
      isChatIdleExpiredForUser("2026-08-01T10:00:00.000Z", now)
    ).toBe(false);
  });
});
