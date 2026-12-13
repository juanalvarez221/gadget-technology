#!/usr/bin/env node
/**
 * UX checks for home categories fullscreen + scroll comfort.
 * Run inside app container OR against a local/base URL:
 *   VERIFY_BASE_URL=http://127.0.0.1:3000 node scripts/verify/categories-ux.mjs
 */
const BASE = process.env.VERIFY_BASE_URL ?? "http://127.0.0.1:3000";

const VIEWPORTS = [
  { name: "iphone-se", width: 375, height: 667 },
  { name: "iphone-14", width: 390, height: 844 },
  { name: "pixel", width: 412, height: 915 },
  { name: "tablet", width: 768, height: 1024 },
  { name: "desktop", width: 1280, height: 800 },
];

async function main() {
  let playwright;
  try {
    playwright = await import("playwright");
  } catch {
    console.error("[categories-ux] playwright not available; HTML smoke only");
    const res = await fetch(BASE + "/");
    const html = await res.text();
    const ok =
      res.status === 200 &&
      html.includes('id="categorias"') &&
      html.includes("Portátiles") &&
      html.includes("Tablets") &&
      html.includes("h-[100svh]");
    console.log(JSON.stringify({ mode: "smoke", ok, status: res.status }, null, 2));
    process.exit(ok ? 0 : 1);
  }

  const browser = await playwright.chromium.launch({ headless: true });
  const results = [];

  for (const vp of VIEWPORTS) {
    const page = await browser.newPage({ viewport: { width: vp.width, height: vp.height } });
    const errors = [];
    await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 60_000 });

    const section = page.locator("#categorias");
    if ((await section.count()) !== 1) errors.push("missing #categorias");

    const box = await section.boundingBox();
    if (!box) {
      errors.push("no bounding box");
    } else {
      // Fullscreen: height must cover the viewport (±2px tolerance for subpixels)
      if (Math.abs(box.height - vp.height) > 2 && box.height < vp.height - 2) {
        errors.push(`height ${Math.round(box.height)} < viewport ${vp.height}`);
      }
      // No horizontal overflow from the section
      if (box.width > vp.width + 2) {
        errors.push(`width overflow ${Math.round(box.width)} > ${vp.width}`);
      }
    }

    // All 12 category labels visible in DOM
    for (const label of [
      "Portátiles",
      "Tablets",
      "Monitores",
      "Componentes",
      "Teclados",
      "Webcams",
      "Audio",
      "Mouses",
      "Impresión POS",
      "Energía",
      "Redes",
      "Accesorios",
    ]) {
      const n = await section.getByRole("heading", { name: label, level: 3 }).count();
      if (n < 1) errors.push(`missing tile "${label}"`);
    }

    // Scroll into view and ensure section is roughly filling the screen
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(250);
    const after = await section.boundingBox();
    if (after) {
      // Top should be near 0 or just under header (~76px)
      if (after.y > 120) {
        errors.push(`after scroll top y=${Math.round(after.y)} (expected near header)`);
      }
    }

    // No document horizontal scroll
    const scrollW = await page.evaluate(() => ({
      sw: document.documentElement.scrollWidth,
      cw: document.documentElement.clientWidth,
    }));
    if (scrollW.sw > scrollW.cw + 2) {
      errors.push(`page horizontal scroll ${scrollW.sw} > ${scrollW.cw}`);
    }

    results.push({ viewport: vp.name, ok: errors.length === 0, errors });
    await page.close();
  }

  await browser.close();
  const failed = results.filter((r) => !r.ok);
  console.log(JSON.stringify({ base: BASE, passed: results.length - failed.length, failed: failed.length, results }, null, 2));
  process.exit(failed.length ? 1 : 0);
}

main().catch((err) => {
  console.error("[categories-ux]", err);
  process.exit(1);
});
