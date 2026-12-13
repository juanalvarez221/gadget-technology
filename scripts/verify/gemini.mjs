#!/usr/bin/env node
/**
 * Gemini configuration verifier.
 *
 * Offline by default. Opt-in live check via `VERIFY_GEMINI_LIVE=1` calls
 * `models/{model}` (metadata only) — no generateContent, no token bill.
 */
import { createReport, describeSecret, fetchWithTimeout, read } from "./_lib.mjs";

async function main() {
  const report = createReport("verify:gemini");

  const apiKey = read("GEMINI_API_KEY");
  const model = read("GEMINI_MODEL") ?? "gemini-3.5-flash";
  const live = read("VERIFY_GEMINI_LIVE") === "1";

  if (!apiKey) {
    report.blocked(
      "GEMINI_API_KEY",
      "absent — OpenAI-only or deterministic path; set the key to enable Gemini primary"
    );
    return report.finish();
  }

  if (/^AQ\./.test(apiKey) || /^AIza/.test(apiKey)) {
    report.ok("GEMINI_API_KEY", describeSecret("GEMINI_API_KEY"));
  } else {
    report.warn(
      "GEMINI_API_KEY",
      "unexpected prefix (expected AQ. or AIza); check the value"
    );
  }

  for (const [name, fallback, max] of [
    ["GEMINI_MAX_TOKENS", 800, 4000],
    ["GEMINI_TIMEOUT_MS", 20000, 60000],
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

  const costMode = (read("GEMINI_COST_MODE") ?? "free").toLowerCase();
  if (costMode !== "free" && costMode !== "paid") {
    report.fail("GEMINI_COST_MODE", "expected free|paid");
  } else {
    report.ok("GEMINI_COST_MODE", costMode);
  }

  const provider = (read("AI_LLM_PROVIDER") ?? "auto").toLowerCase();
  if (!["auto", "groq", "openai", "gemini"].includes(provider)) {
    report.fail("AI_LLM_PROVIDER", "expected auto|groq|openai|gemini");
  } else {
    report.ok("AI_LLM_PROVIDER", provider);
  }

  if (!live) {
    report.skip(
      "live model metadata",
      "set VERIFY_GEMINI_LIVE=1 to GET models/{model} (no generateContent)"
    );
    return report.finish();
  }

  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}`;
    const response = await fetchWithTimeout(url, {
      headers: { "x-goog-api-key": apiKey },
    });

    if (response.status === 401 || response.status === 403) {
      report.fail("live model metadata", `${response.status} — the key is rejected`);
    } else if (response.status === 404) {
      report.fail("GEMINI_MODEL", `${model} not found for this key`);
    } else if (!response.ok) {
      const body = await response.text().catch(() => "");
      report.fail(
        "live model metadata",
        `HTTP ${response.status}: ${body.slice(0, 160)}`
      );
    } else {
      report.ok("GEMINI_MODEL", `${model} available to this key`);
    }
  } catch (error) {
    report.fail(
      "live model metadata",
      error instanceof Error ? error.message : "request failed"
    );
  }

  return report.finish();
}

await main();
