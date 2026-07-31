/**
 * Shared plumbing for the Phase 12 verifiers.
 *
 * Exit-code contract, used by `verify:production-readiness`:
 *   0 = PASS     — the check ran and succeeded
 *   1 = FAIL     — the check ran and found a real problem
 *   2 = BLOCKED  — the check could not run (missing credentials, service down)
 *
 * Verifiers never print secret values. They report presence, length class and
 * shape only.
 */

export const EXIT_PASS = 0;
export const EXIT_FAIL = 1;
export const EXIT_BLOCKED = 2;

export function present(name) {
  const value = process.env[name];
  return typeof value === "string" && value.trim().length > 0;
}

export function read(name) {
  const value = process.env[name];
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : undefined;
}

/** Safe description of a secret: never the value, only its shape. */
export function describeSecret(name) {
  const value = read(name);
  if (!value) return "missing";
  const length = value.length;
  const bucket = length < 16 ? "short" : length < 48 ? "medium" : "long";
  return `set (${bucket}, ${length} chars)`;
}

export function createReport(title) {
  const lines = [];
  let failures = 0;
  let blocked = 0;
  let warnings = 0;

  return {
    ok(label, detail) {
      lines.push(`  PASS    ${label}${detail ? ` — ${detail}` : ""}`);
    },
    warn(label, detail) {
      warnings += 1;
      lines.push(`  WARN    ${label}${detail ? ` — ${detail}` : ""}`);
    },
    fail(label, detail) {
      failures += 1;
      lines.push(`  FAIL    ${label}${detail ? ` — ${detail}` : ""}`);
    },
    blocked(label, detail) {
      blocked += 1;
      lines.push(`  BLOCKED ${label}${detail ? ` — ${detail}` : ""}`);
    },
    skip(label, detail) {
      lines.push(`  SKIP    ${label}${detail ? ` — ${detail}` : ""}`);
    },
    /**
     * Prints the report and sets the process exit code. It deliberately does
     * not call `process.exit()`: killing the loop while undici still holds
     * keep-alive sockets crashes Node on Windows. Callers must return right
     * after calling this.
     */
    finish() {
      console.log(`[${title}]`);
      for (const line of lines) console.log(line);

      let code = EXIT_PASS;
      if (failures > 0) {
        console.log(
          `[${title}] FAIL — ${failures} failed, ${blocked} blocked, ${warnings} warnings`
        );
        code = EXIT_FAIL;
      } else if (blocked > 0) {
        console.log(
          `[${title}] BLOCKED — ${blocked} checks could not run, ${warnings} warnings`
        );
        code = EXIT_BLOCKED;
      } else {
        console.log(`[${title}] PASS — ${warnings} warnings`);
      }

      process.exitCode = code;
      return code;
    },
  };
}

/** fetch with a hard timeout so a hung endpoint cannot stall CI. */
export async function fetchWithTimeout(url, options = {}, timeoutMs = 8000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(url, { ...options, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}
