import { readFileSync, readdirSync, existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const SRC = join(process.cwd(), "src");

function walk(dir: string, acc: string[] = []): string[] {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const full = join(dir, entry.name);
    if (entry.isDirectory()) walk(full, acc);
    else if (/\.(ts|tsx|js|jsx)$/.test(entry.name)) acc.push(full);
  }
  return acc;
}

describe("database secret isolation", () => {
  it("does not put DATABASE_URL or password material in client modules", () => {
    const files = walk(SRC);
    const offenders: string[] = [];
    for (const file of files) {
      const rel = file.replace(SRC, "src").replace(/\\/g, "/");
      if (rel.includes("env.server") || rel.includes("pool.server") || rel.includes("client.server")) {
        continue;
      }
      // Client components / public env must not see the DB URL.
      if (!rel.includes(".server.") && !rel.includes("/api/")) {
        const text = readFileSync(file, "utf8");
        if (
          text.includes("DATABASE_URL") ||
          text.includes("encrypted_password") ||
          text.includes("requireDatabaseUrl")
        ) {
          offenders.push(rel);
        }
      }
    }
    expect(offenders).toEqual([]);
  });

  it("does not ship a browser DB client", () => {
    expect(existsSync(join(SRC, "lib/db/client.browser.ts"))).toBe(false);
  });
});
