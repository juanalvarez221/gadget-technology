#!/usr/bin/env node
/**
 * Wompi configuration verifier (Phase 12).
 *
 * Offline by default: key shapes, secret presence, environment coherence and
 * redirect URL. The live check is opt-in via `VERIFY_WOMPI_LIVE=1` and only
 * reads the merchant record (`GET /v1/merchants/:public_key`) — it never
 * creates a transaction.
 *
 * The signature algorithm itself is covered by `tests/unit/wompi-integrity.test.ts`.
 */
import { createReport, describeSecret, fetchWithTimeout, read } from "./_lib.mjs";

async function main() {
  const report = createReport("verify:wompi");

  const provider = (read("PAYMENTS_PROVIDER") ?? "whatsapp").toLowerCase();
  const publicKey = read("NEXT_PUBLIC_WOMPI_PUBLIC_KEY");
  const integritySecret = read("WOMPI_INTEGRITY_SECRET");
  const eventsSecret = read("WOMPI_EVENTS_SECRET");
  const siteUrl = read("NEXT_PUBLIC_SITE_URL");
  const live = read("VERIFY_WOMPI_LIVE") === "1";

  if (provider === "whatsapp" && !publicKey) {
    report.blocked(
      "credentials",
      "PAYMENTS_PROVIDER=whatsapp and no Wompi key configured — card capture is intentionally off (ADR-001)"
    );
    return report.finish();
  }

  if (!publicKey) {
    report.fail(
      "NEXT_PUBLIC_WOMPI_PUBLIC_KEY",
      `missing while PAYMENTS_PROVIDER=${provider}`
    );
    return report.finish();
  }

  const isTest = publicKey.startsWith("pub_test_");
  const isProd = publicKey.startsWith("pub_prod_");

  if (/^prv_/.test(publicKey)) {
    report.fail(
      "NEXT_PUBLIC_WOMPI_PUBLIC_KEY",
      "a private key is exposed to the browser — rotate it now"
    );
  } else if (!isTest && !isProd) {
    report.fail(
      "NEXT_PUBLIC_WOMPI_PUBLIC_KEY",
      "expected a pub_test_… or pub_prod_… key"
    );
  } else {
    report.ok(
      "NEXT_PUBLIC_WOMPI_PUBLIC_KEY",
      `${isTest ? "sandbox" : "production"} key`
    );
  }

  const privateKey = read("WOMPI_PRIVATE_KEY");
  if (!privateKey) {
    report.fail("WOMPI_PRIVATE_KEY", "required for API lookups (server-only)");
  } else if (/^pub_/.test(privateKey)) {
    report.fail("WOMPI_PRIVATE_KEY", "this looks like a public key");
  } else if (!/^prv_(test|prod)_/.test(privateKey)) {
    report.fail("WOMPI_PRIVATE_KEY", "expected a prv_test_… or prv_prod_… key");
  } else if (isProd && privateKey.startsWith("prv_test_")) {
    report.fail("WOMPI_PRIVATE_KEY", "sandbox private key with a production public key");
  } else if (isTest && privateKey.startsWith("prv_prod_")) {
    report.fail("WOMPI_PRIVATE_KEY", "production private key with a sandbox public key");
  } else {
    report.ok("WOMPI_PRIVATE_KEY", describeSecret("WOMPI_PRIVATE_KEY"));
  }

  for (const [name, value] of [
    ["WOMPI_INTEGRITY_SECRET", integritySecret],
    ["WOMPI_EVENTS_SECRET", eventsSecret],
  ]) {
    if (!value) {
      report.fail(name, "required to sign checkouts and verify webhooks");
    } else if (value === publicKey) {
      report.fail(name, "must not equal the public key");
    } else {
      report.ok(name, describeSecret(name));
    }
  }

  if (isProd && read("NODE_ENV") !== "production") {
    report.warn(
      "environment",
      "a production Wompi key is configured outside NODE_ENV=production"
    );
  }

  if (!siteUrl) {
    report.fail(
      "NEXT_PUBLIC_SITE_URL",
      "required so Wompi can redirect back after payment"
    );
  } else {
    try {
      const parsed = new URL(siteUrl);
      if (isProd && parsed.protocol !== "https:") {
        report.fail("NEXT_PUBLIC_SITE_URL", "production redirects must use https");
      } else {
        report.ok("redirect origin", parsed.origin);
      }
    } catch {
      report.fail("NEXT_PUBLIC_SITE_URL", "is not a valid URL");
    }
  }

  if (!live) {
    report.skip(
      "live merchant lookup",
      "set VERIFY_WOMPI_LIVE=1 to call GET /v1/merchants/:public_key (read-only)"
    );
    return report.finish();
  }

  const base = isProd ? "https://production.wompi.co" : "https://sandbox.wompi.co";

  try {
    const response = await fetchWithTimeout(`${base}/v1/merchants/${publicKey}`);
    if (!response.ok) {
      report.fail("live merchant lookup", `HTTP ${response.status} from ${base}`);
    } else {
      const payload = await response.json();
      const accepted = payload?.data?.accepted_currencies ?? [];
      report.ok("live merchant lookup", `${base} responded 200`);
      if (Array.isArray(accepted) && accepted.length > 0 && !accepted.includes("COP")) {
        report.fail("accepted currencies", "merchant does not accept COP");
      } else {
        report.ok("accepted currencies", "COP accepted");
      }
    }
  } catch (error) {
    report.fail(
      "live merchant lookup",
      error instanceof Error ? error.message : "request failed"
    );
  }

  return report.finish();
}

await main();
