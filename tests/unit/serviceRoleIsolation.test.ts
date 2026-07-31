import { readFileSync, readdirSync } from "node:fs";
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

describe("service role isolation", () => {
  it("does not reference SUPABASE_SERVICE_ROLE_KEY outside server-only modules", () => {
    const files = walk(SRC);
    const offenders: string[] = [];
    for (const file of files) {
      const rel = file.replace(SRC, "src").replace(/\\/g, "/");
      if (
        rel.includes("env.server") ||
        rel.includes("client.server") ||
        rel.includes("SupabaseCatalogRepository") ||
        rel.includes("catalog/index")
      ) {
        continue;
      }
      const text = readFileSync(file, "utf8");
      if (text.includes("SUPABASE_SERVICE_ROLE_KEY") || text.includes("serviceRoleKey")) {
        offenders.push(rel);
      }
    }
    expect(offenders).toEqual([]);
  });

  it("keeps client.browser free of service role imports", () => {
    const text = readFileSync(
      join(SRC, "lib/db/client.browser.ts"),
      "utf8"
    );
    expect(text).not.toMatch(/SERVICE_ROLE|serviceRole|env\.server/);
    expect(text).toMatch(/ANON|anon/i);
  });
});
