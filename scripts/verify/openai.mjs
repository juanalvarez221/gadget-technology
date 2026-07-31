#!/usr/bin/env node
/**
 * OpenAI configuration verifier (Phase 12).
 *
 * Offline by default: it only inspects shape and budget settings. The network
 * check is opt-in via `VERIFY_OPENAI_LIVE=1` and uses `GET /v1/models`, which
 * lists models without generating tokens. No completion is ever requested.
 */
import { createReport, describeSecret, fetchWithTimeout, read } from "./_lib.mjs";

async function main() {
  const report = createReport("verify:openai");

  const apiKey = read("OPENAI_API_KEY");
  const model = read("OPENAI_MODEL") ?? "gpt-4o-mini";
  const live = read("VERIFY_OPENAI_LIVE") === "1";

  if (!apiKey) {
    report.blocked(
      "OPENAI_API_KEY",
      "absent — the Inspector answers from the deterministic engine; set the key to enable the LLM path"
    );
    return report.finish();
  }

  if (!/^sk-/.test(apiKey)) {
    report.warn("OPENAI_API_KEY", "does not start with 'sk-'; check the value");
  } else {
    report.ok("OPENAI_API_KEY", describeSecret("OPENAI_API_KEY"));
  }

  for (const [name, fallback, max] of [
    ["OPENAI_MAX_TOKENS", 800, 4000],
    ["OPENAI_TIMEOUT_MS", 20000, 60000],
  ]) {
    const raw = read(name);
    const value = raw ? Number(raw) : fallback;
    if (!Number.isFinite(value) || value <= 0) {
      report.fail(name, "must be a positive integer");
    } else if (value > max) {
      report.warn(name, `${value} is above the recommended ceiling of ${max}`);
    } else {
      report.ok(name, String(value));
    }
  }

  const budget = Number(read("AI_DAILY_BUDGET_USD") ?? "5");
  if (!Number.isFinite(budget) || budget <= 0) {
    report.fail("AI_DAILY_BUDGET_USD", "must be a positive number");
  } else {
    report.ok("AI_DAILY_BUDGET_USD", `${budget} USD/day cost guard`);
  }

  if (!live) {
    report.skip(
      "live model listing",
      "set VERIFY_OPENAI_LIVE=1 to call GET /v1/models (listing only, no tokens billed)"
    );
    return report.finish();
  }

  try {
    const response = await fetchWithTimeout("https://api.openai.com/v1/models", {
      headers: { Authorization: `Bearer ${apiKey}` },
    });

    if (response.status === 401) {
      report.fail("live model listing", "401 — the key is rejected");
    } else if (!response.ok) {
      report.fail("live model listing", `HTTP ${response.status}`);
    } else {
      const payload = await response.json();
      const ids = new Set((payload.data ?? []).map((entry) => entry.id));
      report.ok("live model listing", `${ids.size} models visible`);
      if (ids.has(model)) {
        report.ok("OPENAI_MODEL", `${model} available to this key`);
      } else {
        report.fail("OPENAI_MODEL", `${model} is not available to this key`);
      }
    }
  } catch (error) {
    report.fail(
      "live model listing",
      error instanceof Error ? error.message : "request failed"
    );
  }

  return report.finish();
}

await main();
