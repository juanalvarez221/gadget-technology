#!/usr/bin/env node
/**
 * Health probe verifier (Phase 12).
 *
 * Hits `/api/health/live` and `/api/health/ready` on a running instance.
 * BLOCKED (exit 2) when nothing answers — that means "not deployed yet", not
 * "broken code".
 *
 * Target resolution: --target=<url>, then HEALTHCHECK_URL, then
 * NEXT_PUBLIC_SITE_URL, then http://127.0.0.1:3000.
 */
import { createReport, fetchWithTimeout, read } from "./_lib.mjs";

function resolveTarget() {
  const flag = process.argv.find((value) => value.startsWith("--target="));
  if (flag) return flag.slice("--target=".length);
  return (
    read("HEALTHCHECK_URL") ?? read("NEXT_PUBLIC_SITE_URL") ?? "http://127.0.0.1:3000"
  );
}

async function main() {
  const report = createReport("verify:health");
  const target = resolveTarget();

  let base;
  try {
    base = new URL(target);
  } catch {
    report.fail("target", `"${target}" is not a valid URL`);
    return report.finish();
  }

  report.ok("target", base.origin);

  try {
    const response = await fetchWithTimeout(new URL("/api/health/live", base));
    if (response.status !== 200) {
      report.fail("/api/health/live", `HTTP ${response.status}`);
      return report.finish();
    }
    report.ok("/api/health/live", "200");
  } catch (error) {
    report.blocked(
      "/api/health/live",
      `${error instanceof Error ? error.message : "unreachable"} — start the server first`
    );
    return report.finish();
  }

  try {
    const response = await fetchWithTimeout(new URL("/api/health/ready", base));
    const payload = await response.json().catch(() => null);

    if (response.status === 200) {
      report.ok("/api/health/ready", "200 ready");
    } else if (response.status === 503) {
      report.fail("/api/health/ready", "503 not ready");
    } else {
      report.fail("/api/health/ready", `HTTP ${response.status}`);
    }

    for (const check of payload?.checks ?? []) {
      if (check.status === "ok") report.ok(`ready:${check.name}`, check.detail);
      else if (check.status === "fail") report.fail(`ready:${check.name}`, check.detail);
      else if (check.status === "degraded") report.warn(`ready:${check.name}`, check.detail);
      else report.skip(`ready:${check.name}`, check.detail);
    }
  } catch (error) {
    report.fail(
      "/api/health/ready",
      error instanceof Error ? error.message : "request failed"
    );
  }

  return report.finish();
}

await main();
