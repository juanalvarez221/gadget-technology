#!/usr/bin/env node
/**
 * Groq configuration verifier.
 *
 * Offline by default. Opt-in live check via `VERIFY_GROQ_LIVE=1` calls
 * GET /openai/v1/models (listing only) — no completion, no billed tokens.
 */
import { createReport, describeSecret, fetchWithTimeout, read } from "./_lib.mjs";

async function main() {
  const report = createReport("verify:groq");

  const apiKey = read("GROQ_API_KEY");
  const model = read("GROQ_MODEL") ?? "openai/gpt-oss-20b";
  const live = read("VERIFY_GROQ_LIVE") === "1";

  if (!apiKey) {
    report.blocked(
      "GROQ_API_KEY",
      "absent — Gemini/OpenAI or deterministic path; set the key to enable Groq primary"
    );
    return report.finish();
  }

  if (/^gsk_/.test(apiKey)) {
    report.ok("GROQ_API_KEY", describeSecret("GROQ_API_KEY"));
  } else {
    report.warn("GROQ_API_KEY", "unexpected prefix (expected gsk_); check the value");
  }

  for (const [name, fallback, max] of [
    ["GROQ_MAX_TOKENS", 800, 4000],
    ["GROQ_TIMEOUT_MS", 20000, 60000],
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

  const costMode = (read("GROQ_COST_MODE") ?? "paid").toLowerCase();
  if (costMode !== "free" && costMode !== "paid") {
    report.fail("GROQ_COST_MODE", "expected free|paid");
  } else {
    report.ok("GROQ_COST_MODE", costMode);
  }

  const provider = (read("AI_LLM_PROVIDER") ?? "auto").toLowerCase();
  if (!["auto", "groq", "openai", "gemini"].includes(provider)) {
    report.fail("AI_LLM_PROVIDER", "expected auto|groq|openai|gemini");
  } else {
    report.ok("AI_LLM_PROVIDER", provider);
  }

  if (!live) {
    report.skip(
      "live model listing",
      "set VERIFY_GROQ_LIVE=1 to GET /openai/v1/models (listing only)"
    );
    return report.finish();
  }

  try {
    const response = await fetchWithTimeout(
      "https://api.groq.com/openai/v1/models",
      { headers: { Authorization: `Bearer ${apiKey}` } }
    );

    if (response.status === 401 || response.status === 403) {
      report.fail("live model listing", `${response.status} — the key is rejected`);
    } else if (!response.ok) {
      const body = await response.text().catch(() => "");
      report.fail(
        "live model listing",
        `HTTP ${response.status}: ${body.slice(0, 160)}`
      );
    } else {
      const payload = await response.json();
      const ids = new Set((payload.data ?? []).map((entry) => entry.id));
      report.ok("live model listing", `${ids.size} models visible`);
      if (ids.has(model)) {
        report.ok("GROQ_MODEL", `${model} available to this key`);
      } else {
        report.fail("GROQ_MODEL", `${model} is not available to this key`);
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
