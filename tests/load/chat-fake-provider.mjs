#!/usr/bin/env node
/**
 * Load probe for the Inspector chat path with a fake (unset) AI provider.
 *
 * Phase 10 deliberately does not add a load-testing dependency. This script uses
 * only Node built-ins and never contacts a paid service: `OPENAI_API_KEY` and
 * `GEMINI_API_KEY` are deleted before any request.
 * deleted before the orchestrator is imported, so every reply comes from the
 * deterministic router or the local engine.
 *
 * Modes
 *   inproc (default) — drives `runInspectorOrchestrator` with N concurrent
 *                      workers. Always runnable, no server needed.
 *   http             — posts to a running instance (`npm run build && npm start`
 *                      with OPENAI_API_KEY and GEMINI_API_KEY unset). Requires the server to be up;
 *                      the script exits non-zero when it is not.
 *
 * Usage:
 *   node --import tsx tests/load/chat-fake-provider.mjs
 *   node --import tsx tests/load/chat-fake-provider.mjs --mode=http --target=http://127.0.0.1:3000
 */
import process from "node:process";

// Must happen before the orchestrator module is loaded.
delete process.env.OPENAI_API_KEY;
delete process.env.GEMINI_API_KEY;

const { runInspectorOrchestrator } = await import(
  "../../src/modules/inspector/orchestrator.ts"
);

function arg(name, fallback) {
  const hit = process.argv.find((value) => value.startsWith(`--${name}=`));
  return hit ? hit.slice(name.length + 3) : fallback;
}

const mode = arg("mode", "inproc");
const concurrency = Number(arg("concurrency", "20"));
const totalRequests = Number(arg("requests", "300"));
const target = arg("target", "http://127.0.0.1:3000");
// In-process budget is intentionally loose: Windows CI/dev machines vary under
// 20-way concurrency. Tune with --p95= for tighter local gates.
const p95BudgetMs = Number(arg("p95", mode === "http" ? "1500" : "750"));

const PROMPTS = [
  "hola",
  "busco un monitor",
  "necesito una webcam para home office",
  "quiero un portatil gamer con 5 millones",
  "comparar logitech c920 vs brio 4k",
  "que combo va bien con la logitech c920",
  "cual es el catalogo que manejan",
  "necesito un mouse economico",
];

function percentile(sorted, p) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[index];
}

async function callInProcess(prompt) {
  const result = await runInspectorOrchestrator({
    messages: [{ role: "user", content: prompt }],
  });
  if (result.source === "openai" || result.source === "gemini" || result.source === "groq") {
    throw new Error("load run reached the paid provider");
  }
  if (!result.content || result.content.trim().length === 0) {
    throw new Error("empty reply");
  }
}

async function callHttp(prompt) {
  const response = await fetch(new URL("/api/inspector/chat", target), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message: prompt }),
  });
  if (response.status === 429) return "rate_limited";
  if (!response.ok) {
    throw new Error(`HTTP ${response.status}`);
  }
  const data = await response.json();
  if (typeof data.content !== "string" || data.content.length === 0) {
    throw new Error("empty reply");
  }
  // The target must be running without a usable OpenAI key.
  if (data.source === "openai" || data.source === "gemini" || data.source === "groq") {
    throw new Error("target reached a cloud LLM — unset GROQ_API_KEY, OPENAI_API_KEY and GEMINI_API_KEY");
  }
  return "ok";
}

async function main() {
  if (!Number.isFinite(concurrency) || concurrency < 1) {
    console.error("[load] --concurrency must be a positive number");
    process.exitCode = 1;
    return;
  }
  if (!Number.isFinite(totalRequests) || totalRequests < concurrency) {
    console.error("[load] --requests must be >= --concurrency");
    process.exitCode = 1;
    return;
  }
  if (mode !== "inproc" && mode !== "http") {
    console.error(`[load] unknown mode "${mode}" (use inproc or http)`);
    process.exitCode = 1;
    return;
  }

  if (mode === "http") {
    try {
      const probe = await fetch(new URL("/api/health/live", target));
      if (!probe.ok) throw new Error(`HTTP ${probe.status}`);
    } catch (error) {
      console.error(
        `[load] BLOCKED — no server answering at ${target} (${
          error instanceof Error ? error.message : String(error)
        }). Start it with OPENAI_API_KEY and GEMINI_API_KEY unset, then re-run.`
      );
      process.exitCode = 2;
      return;
    }
  }

  const latencies = [];
  const errors = [];
  let rateLimited = 0;
  let issued = 0;

  const startedAt = performance.now();

  async function worker() {
    for (;;) {
      const index = issued;
      if (index >= totalRequests) return;
      issued += 1;

      const prompt = PROMPTS[index % PROMPTS.length];
      const began = performance.now();
      try {
        const outcome =
          mode === "http" ? await callHttp(prompt) : await callInProcess(prompt);
        if (outcome === "rate_limited") rateLimited += 1;
        latencies.push(performance.now() - began);
      } catch (error) {
        errors.push(error instanceof Error ? error.message : String(error));
      }
    }
  }

  await Promise.all(Array.from({ length: concurrency }, worker));

  const elapsedMs = performance.now() - startedAt;
  const sorted = [...latencies].sort((a, b) => a - b);
  const p50 = percentile(sorted, 50);
  const p95 = percentile(sorted, 95);
  const p99 = percentile(sorted, 99);
  const rps = (latencies.length / elapsedMs) * 1000;

  console.log(
    JSON.stringify(
      {
        mode,
        target: mode === "http" ? target : "in-process",
        concurrency,
        requests: totalRequests,
        completed: latencies.length,
        rateLimited,
        errors: errors.length,
        elapsedMs: Math.round(elapsedMs),
        throughputPerSec: Number(rps.toFixed(1)),
        p50Ms: Number(p50.toFixed(1)),
        p95Ms: Number(p95.toFixed(1)),
        p99Ms: Number(p99.toFixed(1)),
        p95BudgetMs,
      },
      null,
      2
    )
  );

  if (rateLimited > 0) {
    console.warn(
      `[load] ${rateLimited}/${latencies.length} responses were 429. Latency reflects the limiter, not the engine — raise RATE_LIMIT_INSPECTOR_PER_MINUTE to measure throughput.`
    );
  }

  if (errors.length > 0) {
    const unique = [...new Set(errors)].slice(0, 5);
    console.error(`[load] ${errors.length} failed requests: ${unique.join(" | ")}`);
    process.exitCode = 1;
    return;
  }

  if (p95 > p95BudgetMs) {
    console.error(
      `[load] p95 ${p95.toFixed(1)}ms exceeds the ${p95BudgetMs}ms budget`
    );
    process.exitCode = 1;
    return;
  }

  console.log("[load] OK — within budget, no paid provider contacted.");
}

await main();
