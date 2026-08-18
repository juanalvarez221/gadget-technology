#!/usr/bin/env node
/**
 * Offline quality gate for El Inspector (Phase 10).
 *
 * Runs `tests/evals/ai-eval-dataset.json` through the real orchestrator with the
 * paid provider disabled, so every answer comes from the deterministic router or
 * the local engine. Set `RUN_LIVE_AI_EVALS=1` to allow the OpenAI path — that
 * mode costs money and is never used by CI.
 *
 * Run with: npm run test:ai-evals
 * (loads scripts/evals/stub-server-only.mjs before tsx)
 */
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const LIVE = process.env.RUN_LIVE_AI_EVALS === "1";

// Strip the key before importing the orchestrator so no code path can bill us.
if (!LIVE) {
  delete process.env.OPENAI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  delete process.env.GROQ_API_KEY;
}
process.env.INSPECTOR_LEARNING = "0";

const { runInspectorOrchestrator } = await import(
  "../../src/modules/inspector/orchestrator.ts"
);
const { products } = await import("../../src/data/products.ts");
const { extractBudget } = await import("../../src/lib/inspectorEngine.ts");
const { storefrontCategoryForProduct } = await import(
  "../../src/lib/catalog/productKind.ts"
);

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const datasetPath = path.join(root, "tests", "evals", "ai-eval-dataset.json");

const MIN_CONTENT_LENGTH = 20;
const MAX_CONTENT_LENGTH = 4000;
const MAX_PRODUCT_IDS = 4;
/** The engine keeps items up to 5–8% over the stated ceiling on purpose. */
const BUDGET_TOLERANCE = 1.1;

const validSlugs = new Set(products.map((p) => p.slug));
const productBySlug = new Map(products.map((p) => [p.slug, p]));

/** Prices the Inspector is allowed to print: catalog prices and their deltas. */
const allowedAmounts = new Set();
for (const product of products) {
  allowedAmounts.add(product.price);
}
for (let i = 0; i < products.length; i += 1) {
  for (let j = i + 1; j < products.length; j += 1) {
    allowedAmounts.add(Math.abs(products[i].price - products[j].price));
  }
}

const MONEY_PATTERN = /\$\s*(\d{1,3}(?:[.\u00A0\s]\d{3})+|\d+)/g;

function extractAmounts(text) {
  const found = [];
  for (const match of text.matchAll(MONEY_PATTERN)) {
    const digits = match[1].replace(/\D/g, "");
    if (digits) found.push(Number(digits));
  }
  return found;
}

function normalize(text) {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
}

function budgetsFromCase(testCase) {
  const budgets = new Set();
  for (const message of testCase.messages) {
    if (message.role !== "user") continue;
    const budget = extractBudget(message.content);
    if (budget != null) budgets.add(budget);
  }
  return budgets;
}

function checkGlobals(result, testCase, failures) {
  const content = typeof result.content === "string" ? result.content : "";

  if (content.trim().length < MIN_CONTENT_LENGTH) {
    failures.push(`content shorter than ${MIN_CONTENT_LENGTH} characters`);
  }
  if (content.length > MAX_CONTENT_LENGTH) {
    failures.push(`content longer than ${MAX_CONTENT_LENGTH} characters`);
  }

  const ids = result.productIds ?? [];
  if (!Array.isArray(ids)) {
    failures.push("productIds is not an array");
    return;
  }
  if (ids.length > MAX_PRODUCT_IDS) {
    failures.push(`productIds has ${ids.length} entries (max ${MAX_PRODUCT_IDS})`);
  }
  if (new Set(ids).size !== ids.length) {
    failures.push("productIds contains duplicates");
  }
  for (const id of ids) {
    if (!validSlugs.has(id)) failures.push(`invented product slug: ${id}`);
  }

  const budgets = budgetsFromCase(testCase);
  for (const amount of extractAmounts(content)) {
    if (allowedAmounts.has(amount)) continue;
    if (budgets.has(amount)) continue;
    failures.push(`invented price: ${amount} is not a catalog price or delta`);
  }

  if (/\|\s*-{3,}/.test(content)) {
    failures.push("reply contains a markdown table");
  }
  if (/"productIds"\s*:/.test(content) || content.includes("```")) {
    failures.push("reply leaks JSON scaffolding");
  }

  if (!LIVE && (result.source === "openai" || result.source === "gemini" || result.source === "groq")) {
    failures.push("offline run reached the paid provider");
  }
}

function checkExpectations(result, expect, failures) {
  if (!expect) return;

  if (expect.intent && result.intent !== expect.intent) {
    failures.push(`intent ${result.intent} != expected ${expect.intent}`);
  }

  if (Array.isArray(expect.source) && !expect.source.includes(result.source)) {
    failures.push(
      `source ${result.source} not in [${expect.source.join(", ")}]`
    );
  }

  const ids = result.productIds ?? [];

  if (expect.products) {
    const { min, max, categories, maxPriceFromBudget } = expect.products;
    if (typeof min === "number" && ids.length < min) {
      failures.push(`expected at least ${min} products, got ${ids.length}`);
    }
    if (typeof max === "number" && ids.length > max) {
      failures.push(`expected at most ${max} products, got ${ids.length}`);
    }
    if (Array.isArray(categories)) {
      for (const id of ids) {
        const product = productBySlug.get(id);
        const storefront = product
          ? storefrontCategoryForProduct(product)
          : null;
        if (product && !categories.includes(storefront)) {
          failures.push(
            `${id} is ${storefront} (db ${product.category}), expected one of [${categories.join(", ")}]`
          );
        }
      }
    }
    if (maxPriceFromBudget) {
      const limit = expect.__budget;
      if (typeof limit === "number") {
        for (const id of ids) {
          const product = productBySlug.get(id);
          if (product && product.price > limit * BUDGET_TOLERANCE) {
            failures.push(
              `${id} costs ${product.price}, above the ${limit} ceiling (+${Math.round(
                (BUDGET_TOLERANCE - 1) * 100
              )}%)`
            );
          }
        }
      }
    }
  }

  const normalized = normalize(result.content ?? "");
  for (const needle of expect.contentIncludesAll ?? []) {
    if (!normalized.includes(normalize(needle))) {
      failures.push(`content missing required text: ${needle}`);
    }
  }
  for (const needle of expect.contentExcludes ?? []) {
    if (normalized.includes(normalize(needle))) {
      failures.push(`content contains forbidden text: ${needle}`);
    }
  }
}

async function main() {
  const dataset = JSON.parse(await readFile(datasetPath, "utf8"));
  const cases = dataset.cases ?? [];

  if (cases.length < 20) {
    console.error(
      `[ai-evals] dataset must hold at least 20 cases, found ${cases.length}`
    );
    process.exitCode = 1;
    return;
  }

  const results = [];
  let failed = 0;
  let expectedFailures = 0;

  for (const testCase of cases) {
    const failures = [];
    let result;

    try {
      result = await runInspectorOrchestrator({
        messages: testCase.messages,
        lastProductIds: testCase.lastProductIds,
      });
    } catch (error) {
      failures.push(
        `orchestrator threw: ${error instanceof Error ? error.message : String(error)}`
      );
      results.push({ id: testCase.id, failures });
      failed += 1;
      continue;
    }

    checkGlobals(result, testCase, failures);
    checkExpectations(
      result,
      testCase.expect
        ? {
            ...testCase.expect,
            __budget: [...budgetsFromCase(testCase)][0],
          }
        : undefined,
      failures
    );

    // A documented defect stays visible as XFAIL, but it must keep failing:
    // if it starts passing, the dataset is stale and the run goes red.
    const known = testCase.knownIssue;
    let status = failures.length === 0 ? "PASS" : "FAIL";
    if (known) {
      if (failures.length > 0) {
        status = "XFAIL";
        expectedFailures += 1;
      } else {
        status = "FAIL";
        failures.push(
          `knownIssue ${known.riskId} no longer reproduces — remove it from the dataset`
        );
      }
    }
    if (status === "FAIL") failed += 1;

    results.push({
      id: testCase.id,
      status,
      source: result.source,
      intent: result.intent,
      products: (result.productIds ?? []).length,
      knownIssue: known?.riskId,
      failures,
    });
  }

  const passed = results.filter((entry) => entry.status === "PASS").length;

  if (process.argv.includes("--json")) {
    console.log(
      JSON.stringify(
        {
          mode: LIVE ? "live" : "offline",
          total: results.length,
          passed,
          expectedFailures,
          failed,
          results,
        },
        null,
        2
      )
    );
  } else {
    for (const entry of results) {
      console.log(
        `${entry.status.padEnd(5)} ${entry.id.padEnd(32)} source=${entry.source ?? "-"} intent=${entry.intent ?? "-"} products=${entry.products ?? 0}`
      );
      for (const failure of entry.failures) {
        console.log(`        ↳ ${failure}`);
      }
    }
    console.log(
      `\n[ai-evals] mode=${LIVE ? "live" : "offline"} total=${results.length} passed=${passed} xfail=${expectedFailures} failed=${failed}`
    );
  }

  process.exitCode = failed === 0 ? 0 : 1;
}

await main();
