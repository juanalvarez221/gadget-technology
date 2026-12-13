#!/usr/bin/env node
/**
 * Aggregate readiness gate (Phase 12).
 *
 * Runs every check that works without a human in an external dashboard, then
 * prints one honest table. Platform work that cannot run here (no database, no
 * Redis, no Wompi credentials, nothing deployed) is reported as BLOCKED, never
 * as PASS.
 *
 * Exit codes: 0 = all PASS, 1 = at least one FAIL, 2 = no FAIL but BLOCKED work
 * remains.
 */
import { spawnSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { EXIT_BLOCKED, EXIT_FAIL, EXIT_PASS } from "./_lib.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const vitest = path.join(root, "node_modules", "vitest", "vitest.mjs");

const CHECKS = [
  {
    name: "lockfiles",
    args: [path.join(root, "scripts", "check-lockfiles.mjs")],
  },
  {
    name: "env",
    args: [path.join(root, "scripts", "verify", "env.mjs")],
  },
  {
    name: "security tests",
    args: [vitest, "run", "--project", "unit", ...securityTestArgs()],
  },
  {
    name: "ai evals (offline)",
    args: ["--import", "tsx", path.join(root, "scripts", "evals", "run-ai-evals.mjs")],
  },
  {
    name: "load probe (fake provider)",
    args: [
      "--import",
      "tsx",
      path.join(root, "tests", "load", "chat-fake-provider.mjs"),
      "--requests=60",
      "--concurrency=10",
    ],
  },
  { name: "database", args: [path.join(root, "scripts", "verify", "database.mjs")] },
  { name: "redis", args: [path.join(root, "scripts", "verify", "redis.mjs")] },
  { name: "openai", args: [path.join(root, "scripts", "verify", "openai.mjs")] },
  { name: "gemini", args: [path.join(root, "scripts", "verify", "gemini.mjs")] },
  { name: "groq", args: [path.join(root, "scripts", "verify", "groq.mjs")] },
  { name: "wompi", args: [path.join(root, "scripts", "verify", "wompi.mjs")] },
  { name: "health", args: [path.join(root, "scripts", "verify", "health.mjs")] },
];

function securityTestArgs() {
  return [
    "tests/unit/security-headers.test.ts",
    "tests/unit/serviceRoleIsolation.test.ts",
    "tests/unit/rateLimit.test.ts",
    "tests/unit/permissions.test.ts",
    "tests/unit/wompi-integrity.test.ts",
    "tests/unit/logger.test.ts",
  ];
}

const results = [];

for (const check of CHECKS) {
  console.log(`\n──── ${check.name} ────`);
  const run = spawnSync(process.execPath, check.args, {
    cwd: root,
    stdio: "inherit",
    env: process.env,
  });

  const code = run.status ?? 1;
  const status = code === EXIT_PASS ? "PASS" : code === EXIT_BLOCKED ? "BLOCKED" : "FAIL";
  results.push({ name: check.name, status, code });
}

const width = Math.max(...results.map((r) => r.name.length));

console.log("\n──── production readiness ────");
for (const result of results) {
  console.log(`  ${result.status.padEnd(7)} ${result.name.padEnd(width)}  (exit ${result.code})`);
}

const failed = results.filter((r) => r.status === "FAIL");
const blocked = results.filter((r) => r.status === "BLOCKED");

if (failed.length > 0) {
  console.log(
    `\n[verify:production-readiness] FAIL — ${failed.length} failing: ${failed
      .map((r) => r.name)
      .join(", ")}`
  );
  process.exitCode = EXIT_FAIL;
} else if (blocked.length > 0) {
  console.log(
    `\n[verify:production-readiness] BLOCKED — ${blocked.length} checks need platform work: ${blocked
      .map((r) => r.name)
      .join(", ")}. Completa credenciales en .env y la plataforma (Postgres/Upstash/VPS).`
  );
  process.exitCode = EXIT_BLOCKED;
} else {
  console.log("\n[verify:production-readiness] PASS — every offline check green");
  process.exitCode = EXIT_PASS;
}
