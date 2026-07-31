import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/env.server", () => ({
  hasDatabaseEnv: () => false,
  getServerEnv: () => ({
    authLockoutMaxFailures: 5,
    authLockoutWindowMinutes: 15,
    authLockoutBaseMinutes: 15,
    authLockoutMaxMinutes: 720,
  }),
}));

import {
  loginCredentialsSchema,
  LOGIN_FAILURE_MESSAGE,
  safeDashboardNext,
} from "@/lib/auth/loginCredentials";
import {
  clearLoginFailures,
  getLoginLockoutStatus,
  hashAuthSubject,
  honeypotTriggered,
  recordLoginFailure,
  resetLoginGuardsForTests,
} from "@/lib/auth/loginGuard.server";

describe("loginCredentials", () => {
  it("normalizes email and rejects short passwords", () => {
    const ok = loginCredentialsSchema.safeParse({
      email: "  Ops@Gadget.com ",
      password: "CorrectHorse1!",
    });
    expect(ok.success).toBe(true);
    if (ok.success) expect(ok.data.email).toBe("ops@gadget.com");

    const short = loginCredentialsSchema.safeParse({
      email: "ops@gadget.com",
      password: "short1!",
    });
    expect(short.success).toBe(false);
  });

  it("rejects control characters and overlong passwords", () => {
    expect(
      loginCredentialsSchema.safeParse({
        email: "ops@gadget.com",
        password: "CorrectHorse1!\u0000",
      }).success
    ).toBe(false);

    expect(
      loginCredentialsSchema.safeParse({
        email: "ops@gadget.com",
        password: "a".repeat(73),
      }).success
    ).toBe(false);
  });

  it("blocks open redirects", () => {
    expect(safeDashboardNext("/dashboard/orders")).toBe("/dashboard/orders");
    expect(safeDashboardNext("//evil.com")).toBe("/dashboard");
    expect(safeDashboardNext("https://evil.com")).toBe("/dashboard");
    expect(safeDashboardNext("/auth/login")).toBe("/dashboard");
  });
});

describe("loginGuard", () => {
  beforeEach(() => {
    resetLoginGuardsForTests();
  });

  it("hashes subjects without retaining the email", () => {
    const hash = hashAuthSubject("Ops@Gadget.com");
    expect(hash).toHaveLength(64);
    expect(hash).not.toContain("@");
    expect(hash).toBe(hashAuthSubject("ops@gadget.com"));
  });

  it("locks after repeated failures", async () => {
    const email = "lockme@gadget.com";
    for (let i = 0; i < 5; i += 1) {
      await recordLoginFailure(email);
    }
    const status = await getLoginLockoutStatus(email);
    expect(status.locked).toBe(true);
    expect(status.retryAfterSec).toBeGreaterThan(0);

    await clearLoginFailures(email);
    const cleared = await getLoginLockoutStatus(email);
    expect(cleared.locked).toBe(false);
  });

  it("detects honeypot fills", () => {
    expect(honeypotTriggered("")).toBe(false);
    expect(honeypotTriggered("   ")).toBe(false);
    expect(honeypotTriggered("http://spam.test")).toBe(true);
  });
});

describe("opaque login errors", () => {
  it("exposes a single non-enumerating message", () => {
    expect(LOGIN_FAILURE_MESSAGE).toBe("No se pudo iniciar sesión.");
    expect(LOGIN_FAILURE_MESSAGE.toLowerCase()).not.toMatch(
      /password|usuario|email|role|config/
    );
  });
});
