import { describe, expect, it } from "vitest";
import {
  buildContentSecurityPolicy,
  buildSecurityHeaders,
  connectSrcFromEnv,
} from "@/lib/security/headers";

function headerMap(isProduction: boolean) {
  return new Map(
    buildSecurityHeaders({ isProduction }).map((h) => [h.key, h.value])
  );
}

describe("buildSecurityHeaders", () => {
  it("always sets the baseline hardening headers", () => {
    const headers = headerMap(false);
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
    expect(headers.get("Permissions-Policy")).toContain("camera=()");
    expect(headers.get("Permissions-Policy")).toContain("microphone=()");
    expect(headers.get("Content-Security-Policy-Report-Only")).toBeTruthy();
  });

  it("adds HSTS only in production", () => {
    expect(headerMap(false).has("Strict-Transport-Security")).toBe(false);
    const production = headerMap(true).get("Strict-Transport-Security");
    expect(production).toContain("max-age=63072000");
    expect(production).toContain("includeSubDomains");
  });

  it("ships CSP in report-only mode so nothing breaks before enforcement", () => {
    const keys = buildSecurityHeaders({ isProduction: true }).map((h) => h.key);
    expect(keys).toContain("Content-Security-Policy-Report-Only");
    expect(keys).not.toContain("Content-Security-Policy");
  });
});

describe("buildContentSecurityPolicy", () => {
  it("locks framing and object embedding", () => {
    const csp = buildContentSecurityPolicy({ isProduction: true });
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'self'");
    expect(csp).toContain("upgrade-insecure-requests");
  });

  it("allows Wompi checkout to be framed and posted to", () => {
    const csp = buildContentSecurityPolicy({ isProduction: true });
    expect(csp).toContain("frame-src 'self' https://checkout.wompi.co");
    expect(csp).toContain("form-action 'self' https://checkout.wompi.co");
  });

  it("only allows eval outside production", () => {
    expect(buildContentSecurityPolicy({ isProduction: false })).toContain(
      "'unsafe-eval'"
    );
    expect(buildContentSecurityPolicy({ isProduction: true })).not.toContain(
      "'unsafe-eval'"
    );
  });

  it("appends extra connect-src origins", () => {
    const csp = buildContentSecurityPolicy({
      isProduction: true,
      connectSrc: ["https://cdn.example.com"],
    });
    expect(csp).toContain("https://cdn.example.com");
  });
});

describe("connectSrcFromEnv", () => {
  it("extracts origins and ignores malformed values", () => {
    expect(
      connectSrcFromEnv({
        NEXT_PUBLIC_SITE_URL: "https://gadget.example",
      })
    ).toEqual(["https://gadget.example"]);
    expect(
      connectSrcFromEnv({
        NEXT_PUBLIC_SITE_URL: "not-a-url",
      })
    ).toEqual([]);
  });

  it("returns an empty list when nothing is configured", () => {
    expect(connectSrcFromEnv({})).toEqual([]);
  });
});
