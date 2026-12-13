import { describe, expect, it } from "vitest";
import { REDACTED, buildLogEntry, redact } from "@/lib/observability/logger";

describe("redact", () => {
  it("drops values behind sensitive field names", () => {
    const output = redact({
      authorization: "Bearer abc123",
      cookie: "inspector_sid=xyz",
      serviceRoleKey: "super-secret",
      customerEmail: "cliente@example.com",
      telefono: "3001234567",
      orderId: "ord_123",
    }) as Record<string, unknown>;

    expect(output.authorization).toBe(REDACTED);
    expect(output.cookie).toBe(REDACTED);
    expect(output.serviceRoleKey).toBe(REDACTED);
    expect(output.customerEmail).toBe(REDACTED);
    expect(output.telefono).toBe(REDACTED);
    expect(output.orderId).toBe("ord_123");
  });

  it("drops secret-shaped values even under innocent field names", () => {
    const output = redact({
      note: "sk-abcdefghijklmnopqrstuvwxyz012345",
      jwt: "eyJhbGciOi.eyJzdWIiOjEyMw.SflKxwRJSMeKKF2QT4",
      groq: "gsk_abcdefghijklmnopqrstuvwxyz0123456789ABCD",
      wompi: "prv_test_abcdefgh1234",
      contact: "escribime a juan.perez@correo.com",
      card: "4111111111111111",
    }) as Record<string, unknown>;

    expect(output.note).toBe(REDACTED);
    expect(output.jwt).toBe(REDACTED);
    expect(output.groq).toBe(REDACTED);
    expect(output.wompi).toBe(REDACTED);
    expect(output.contact).toBe(REDACTED);
    expect(output.card).toBe(REDACTED);
  });

  it("keeps operational values readable", () => {
    const output = redact({
      status: 200,
      durationMs: 42.5,
      ok: true,
      source: "deterministic",
      productIds: ["logitech-c920s-pro", "logitech-brio-4k"],
    }) as Record<string, unknown>;

    expect(output).toEqual({
      status: 200,
      durationMs: 42.5,
      ok: true,
      source: "deterministic",
      productIds: ["logitech-c920s-pro", "logitech-brio-4k"],
    });
  });

  it("truncates long strings and caps recursion", () => {
    const long = redact({ note: "a".repeat(500) }) as Record<string, string>;
    expect(long.note.endsWith("…[truncated]")).toBe(true);
    expect(long.note.length).toBeLessThan(500);

    const deep = redact({ a: { b: { c: { d: { e: "too deep" } } } } }) as Record<
      string,
      unknown
    >;
    expect(JSON.stringify(deep)).toContain("depth-limit");
  });

  it("never logs a chat transcript", () => {
    const output = redact({
      messages: [{ role: "user", content: "quiero un portatil" }],
      transcript: "hola ...",
    }) as Record<string, unknown>;

    expect(output.messages).toBe(REDACTED);
    expect(output.transcript).toBe(REDACTED);
  });
});

describe("buildLogEntry", () => {
  it("emits a flat, parseable JSON shape", () => {
    const entry = buildLogEntry(
      "info",
      "inspector_usage",
      { source: "deterministic", token: "secret-value" },
      "inspector",
      new Date("2026-07-29T12:00:00.000Z")
    );

    expect(entry.level).toBe("info");
    expect(entry.event).toBe("inspector_usage");
    expect(entry.scope).toBe("inspector");
    expect(entry.time).toBe("2026-07-29T12:00:00.000Z");
    expect(entry.source).toBe("deterministic");
    expect(entry.token).toBe(REDACTED);
    expect(() => JSON.parse(JSON.stringify(entry))).not.toThrow();
  });
});
