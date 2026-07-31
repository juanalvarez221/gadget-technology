#!/usr/bin/env node
/**
 * Upstash Redis verifier (Phase 12).
 *
 * Exercises the REST API the rate limiter uses: PING plus a SET/GET/DEL
 * round-trip on a throwaway key. BLOCKED (exit 2) when Upstash is not
 * configured — the app still works with the in-memory limiter, but rate limits
 * stop being shared across instances (R-13).
 */
import { createReport, fetchWithTimeout, read } from "./_lib.mjs";

async function main() {
  const report = createReport("verify:redis");

  const url = read("UPSTASH_REDIS_REST_URL");
  const token = read("UPSTASH_REDIS_REST_TOKEN");

  if (!url || !token) {
    report.blocked(
      "credentials",
      "UPSTASH_REDIS_REST_URL + UPSTASH_REDIS_REST_TOKEN required; without them the limiter is per-instance (R-13)"
    );
    return report.finish();
  }

  const headers = { Authorization: `Bearer ${token}` };
  const probeKey = `gt:verify:${Date.now()}`;

  async function command(path) {
    const response = await fetchWithTimeout(`${url}/${path}`, { headers });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  }

  try {
    const ping = await command("ping");
    if (String(ping.result).toUpperCase() === "PONG") {
      report.ok("PING", "PONG");
    } else {
      report.fail("PING", `unexpected response: ${JSON.stringify(ping.result)}`);
      return report.finish();
    }
  } catch (error) {
    report.fail("PING", error instanceof Error ? error.message : "failed");
    return report.finish();
  }

  try {
    await command(`set/${probeKey}/ok?EX=30`);
    const value = await command(`get/${probeKey}`);
    if (value.result === "ok") {
      report.ok("SET/GET round-trip", "value matches");
    } else {
      report.fail("SET/GET round-trip", "value mismatch");
    }
    await command(`del/${probeKey}`);
    report.ok("DEL", "probe key removed");
  } catch (error) {
    report.fail("round-trip", error instanceof Error ? error.message : "failed");
  }

  return report.finish();
}

await main();
