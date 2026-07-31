#!/usr/bin/env node
/**
 * Supabase reachability + schema smoke check (Phase 12).
 *
 * Uses the documented PostgREST Data API over HTTP so it runs without extra
 * dependencies. BLOCKED (exit 2) when credentials are absent — that is a
 * platform task, not a code failure.
 */
import { createReport, fetchWithTimeout, read } from "./_lib.mjs";

/** Expected tables from supabase/migrations. */
const TABLES = [
  "categories",
  "products",
  "product_images",
  "product_relations",
  "inventory_levels",
  "store_policies",
  "orders",
  "order_items",
  "payments",
  "payment_events",
  "chat_sessions",
  "chat_messages",
  "user_roles",
];

async function main() {
  const report = createReport("verify:database");

  const url = read("NEXT_PUBLIC_SUPABASE_URL") ?? read("SUPABASE_URL");
  const serviceRoleKey = read("SUPABASE_SERVICE_ROLE_KEY");

  if (!url || !serviceRoleKey) {
    report.blocked(
      "credentials",
      "NEXT_PUBLIC_SUPABASE_URL + SUPABASE_SERVICE_ROLE_KEY required (start Docker + `npm run db:start`, or point at a hosted project)"
    );
    return report.finish();
  }

  const headers = {
    apikey: serviceRoleKey,
    Authorization: `Bearer ${serviceRoleKey}`,
    Accept: "application/json",
  };

  try {
    const response = await fetchWithTimeout(`${url}/rest/v1/`, { headers });
    if (!response.ok) {
      report.blocked("Data API", `HTTP ${response.status}`);
      return report.finish();
    }
    report.ok("Data API", "reachable");
  } catch (error) {
    report.blocked(
      "Data API",
      error instanceof Error ? error.message : "unreachable"
    );
    return report.finish();
  }

  for (const table of TABLES) {
    try {
      const response = await fetchWithTimeout(
        `${url}/rest/v1/${table}?select=*&limit=1`,
        { headers: { ...headers, Prefer: "count=exact", Range: "0-0" } }
      );

      if (response.status === 404) {
        report.fail(table, "missing — run `npm run db:migrate`");
        continue;
      }
      if (!response.ok) {
        report.fail(table, `HTTP ${response.status}`);
        continue;
      }

      const range = response.headers.get("content-range") ?? "";
      const total = range.split("/")[1] ?? "?";
      const isSeedTable = table === "products" || table === "categories";

      if (isSeedTable && total !== "?" && Number(total) === 0) {
        report.fail(table, "table exists but is empty — run `npm run db:seed`");
      } else {
        report.ok(table, `rows: ${total}`);
      }
    } catch (error) {
      report.fail(table, error instanceof Error ? error.message : "query failed");
    }
  }

  return report.finish();
}

await main();
