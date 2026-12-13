import ExcelJS from "exceljs";
import { join } from "node:path";
import { homedir } from "node:os";
import { writeFileSync } from "node:fs";
import pg from "pg";

/**
 * Parse ES-CO numbers: `$150.000,00` → 150000
 */
function parseCop(raw) {
  if (raw == null) return null;
  if (typeof raw === "number" && Number.isFinite(raw)) return Math.round(raw);
  const s = String(raw)
    .replace(/^\uFEFF/, "")
    .trim()
    .replace(/[$€\s]/g, "");
  if (!s || s === "-" || /^n\/?a$/i.test(s)) return null;
  let normalized = s;
  const hasComma = s.includes(",");
  const hasDot = s.includes(".");
  if (hasComma && hasDot) {
    normalized = s.replace(/\./g, "").replace(",", ".");
  } else if (hasComma) {
    normalized = s.replace(",", ".");
  } else if (hasDot) {
    const parts = s.split(".");
    const last = parts[parts.length - 1] ?? "";
    if (
      parts.length > 2 ||
      (parts.length === 2 && last.length === 3 && /^\d+$/.test(last))
    ) {
      normalized = s.replace(/\./g, "");
    }
  }
  const n = Number(normalized);
  return Number.isFinite(n) ? Math.round(n) : null;
}

function cellText(value) {
  if (value == null) return "";
  if (typeof value === "string" || typeof value === "number") return String(value);
  if (typeof value === "object" && "text" in value) return String(value.text ?? "");
  if (typeof value === "object" && "result" in value) return String(value.result ?? "");
  return String(value);
}

/** PCs armados y chasis → 40%. */
function isPcOrChassis(name) {
  const h = name.toUpperCase();
  if (/\bCHASIS\b|\bCAHSIS\b|\bGABINETE\b/.test(h)) return true;
  // PC armado: CPU + board/ram/ssd pattern (misma heurística que productVisualType)
  if (/\bCPU\b/.test(h) && /\b(BOARD|BOAR|BOAD|SSD|RAM|CHASIS)\b/.test(h)) {
    return true;
  }
  if (/\bRYZEN\b/.test(h) && /\b(BOARD|SSD|RAM|CHASIS)\b/.test(h) && !/\bPROCESADOR\b/.test(h)) {
    // Armados tipo "CPU Ryzen … Board …"
    if (/\bCPU\b|\bBOARD\b/.test(h)) return true;
  }
  return false;
}

/** Diademas / auriculares → ~53% (150k → 230k). */
function isHeadsetLike(name, category) {
  const h = name
    .toUpperCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
  if (
    /\bDIADEMA\b|\bAURICULARES?\b|\bAUDIFONOS?\b|\bHEADSET\b|\bBLACKSHARK\b|\bBARRACUDA\b/.test(
      h
    )
  ) {
    return true;
  }
  if (
    category === "audio" &&
    !/\bPARLANTE\b|\bSPEAKER\b|\bSOUNDBAR\b|\bBOMBOX\b|\bPARTYBOX\b/.test(h)
  ) {
    return true;
  }
  return false;
}

function markupFor(name, category) {
  if (isPcOrChassis(name)) return { rate: 0.4, bucket: "pc_chasis" };
  if (isHeadsetLike(name, category)) return { rate: 0.533333, bucket: "headset" };
  return { rate: 0.45, bucket: "general" };
}

/**
 * Precio llamativo COP: prioriza …900 / …9900 / …4900 / …7000 / …5000.
 * Puede quedar levemente bajo el target (p.ej. 40.000 → 39.900).
 */
function toCharmPrice(rawTarget) {
  const target = Math.max(0, Math.round(rawTarget));
  if (target === 0) return 0;
  if (target < 3000) {
    return Math.max(500, Math.round(target / 500) * 500);
  }

  const candidates = new Set();

  // …900 sobre cada millar cercano
  const k0 = Math.floor(target / 1000);
  for (let k = k0 - 3; k <= k0 + 4; k++) {
    if (k < 1) continue;
    const base = k * 1000;
    candidates.add(base - 100); // 39.900
    candidates.add(base + 900); // 40.900
    candidates.add(base + 500);
    candidates.add(base);
  }

  // Terminaniones de “ticket” retail CO
  const t0 = Math.floor(target / 10000) * 10000;
  for (const base of [t0 - 10000, t0, t0 + 10000, t0 + 20000]) {
    if (base < 0) continue;
    for (const end of [0, 5000, 7000, 9000, 4900, 5900, 7900, 9900, 900, -100]) {
      const v = base + end;
      if (v > 0) candidates.add(v);
    }
  }

  const minAllowed = Math.floor(target * 0.965);
  const maxAllowed = Math.ceil(target * 1.045);
  let best = null;
  let bestScore = Infinity;

  for (const c of candidates) {
    if (c < minAllowed || c > maxAllowed || c < 500) continue;
    const dist = Math.abs(c - target);
    const mod1k = c % 1000;
    const mod10k = c % 10000;
    const ends900 = mod1k === 900 || mod10k === 9900 || mod10k === 4900;
    const endsTicket =
      mod10k === 7000 ||
      mod10k === 5000 ||
      mod10k === 9000 ||
      mod10k === 7900 ||
      mod10k === 5900 ||
      mod1k === 500 ||
      mod1k === 0;
    // …900 gana aunque esté un poco más lejos (p.ej. 101.500 → 101.900 / 99.900)
    const score =
      dist + (ends900 ? 0 : endsTicket ? 450 : 900) + (ends900 ? 0 : 200);
    if (score < bestScore) {
      bestScore = score;
      best = c;
    }
  }

  if (best != null) return best;

  const floorK = Math.floor(target / 1000) * 1000;
  return Math.max(900, floorK + 900);
}

async function loadCostsFromXlsx(xlsxPath) {
  const wb = new ExcelJS.Workbook();
  await wb.xlsx.readFile(xlsxPath);
  const ws = wb.worksheets[0];
  if (!ws) throw new Error(`Sin hojas: ${xlsxPath}`);

  /** @type {Map<string, { sku: string, name: string, costCop: number, saleCop: number | null }>} */
  const bySku = new Map();
  ws.eachRow((row, n) => {
    if (n === 1) return;
    const sku = cellText(row.getCell(1).value).trim();
    if (!sku) return;
    const name = cellText(row.getCell(2).value).trim() || sku;
    const costCop = parseCop(cellText(row.getCell(3).value));
    const saleCop = parseCop(cellText(row.getCell(4).value));
    if (costCop == null || costCop < 0) return;
    bySku.set(sku.toUpperCase(), {
      sku,
      name,
      costCop,
      saleCop,
    });
  });
  return bySku;
}

function requiredUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("[repricing] Falta DATABASE_URL. Corré npm run db:env");
    process.exit(1);
  }
  return url;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const xlsxArg = process.argv.find((a) => a.startsWith("--xlsx="));
  const xlsxPath =
    xlsxArg?.slice("--xlsx=".length) ||
    join(homedir(), "Desktop", "INVENTARIO 12 AGO V2.xlsx");

  console.log(`[repricing] Excel: ${xlsxPath}`);
  console.log(`[repricing] Modo: ${apply ? "APPLY (escribe DB)" : "DRY-RUN (no escribe)"}`);

  const costs = await loadCostsFromXlsx(xlsxPath);
  console.log(`[repricing] Costos en Excel: ${costs.size}`);

  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();

  const { rows: products } = await client.query(`
    SELECT p.id, p.sku, p.slug, p.name, p.category, p.cost_cop,
           pp.amount_cop AS current_price
    FROM public.products p
    LEFT JOIN LATERAL (
      SELECT amount_cop
      FROM public.product_prices
      WHERE product_id = p.id AND valid_to IS NULL
      ORDER BY valid_from DESC
      LIMIT 1
    ) pp ON true
    ORDER BY p.category, p.name
  `);

  const report = [];
  let matched = 0;
  let updatedPrice = 0;
  let updatedCost = 0;
  let skippedNoSku = 0;
  let skippedNoCost = 0;
  let unchanged = 0;

  for (const p of products) {
    const skuKey = (p.sku ?? "").trim().toUpperCase();
    if (!skuKey) {
      skippedNoSku += 1;
      continue;
    }
    const src = costs.get(skuKey);
    if (!src || !(src.costCop > 0)) {
      skippedNoCost += 1;
      continue;
    }
    matched += 1;

    const { rate, bucket } = markupFor(p.name, p.category);
    const raw = src.costCop * (1 + rate);
    const nextPrice = toCharmPrice(raw);
    const nextCost = src.costCop;
    const priceChanged = Number(p.current_price) !== nextPrice;
    const costChanged = Number(p.cost_cop ?? -1) !== nextCost;

    report.push({
      sku: p.sku,
      slug: p.slug,
      name: p.name,
      category: p.category,
      bucket,
      cost: nextCost,
      oldPrice: p.current_price,
      rawTarget: Math.round(raw),
      newPrice: nextPrice,
      marginPct: Math.round((nextPrice / nextCost - 1) * 1000) / 10,
      priceChanged,
      costChanged,
    });

    if (!priceChanged && !costChanged) {
      unchanged += 1;
      continue;
    }

    if (apply) {
      await client.query("BEGIN");
      try {
        if (costChanged) {
          await client.query(
            `UPDATE public.products
             SET cost_cop = $2, updated_at = now()
             WHERE id = $1`,
            [p.id, nextCost]
          );
          updatedCost += 1;
        }
        if (priceChanged) {
          await client.query(
            `UPDATE public.product_prices
             SET valid_to = clock_timestamp(), updated_at = now()
             WHERE product_id = $1 AND valid_to IS NULL`,
            [p.id]
          );
          await client.query(
            `INSERT INTO public.product_prices (product_id, amount_cop, valid_from, valid_to)
             VALUES ($1, $2, clock_timestamp() + interval '1 millisecond', NULL)`,
            [p.id, nextPrice]
          );
          updatedPrice += 1;
        }
        await client.query("COMMIT");
      } catch (err) {
        await client.query("ROLLBACK");
        throw err;
      }
    } else {
      if (costChanged) updatedCost += 1;
      if (priceChanged) updatedPrice += 1;
    }
  }

  const byBucket = {};
  for (const r of report) {
    byBucket[r.bucket] = (byBucket[r.bucket] ?? 0) + 1;
  }

  console.log("\n[repricing] Resumen");
  console.table({
    products: products.length,
    matched,
    skippedNoSku,
    skippedNoCost,
    wouldUpdateCost: updatedCost,
    wouldUpdatePrice: updatedPrice,
    unchanged,
    ...byBucket,
  });

  const samples = {
    headset: report.filter((r) => r.bucket === "headset").slice(0, 8),
    pc_chasis: report.filter((r) => r.bucket === "pc_chasis").slice(0, 8),
    general: report.filter((r) => r.bucket === "general").slice(0, 8),
  };
  for (const [k, rows] of Object.entries(samples)) {
    console.log(`\nMuestra ${k}:`);
    console.table(
      rows.map((r) => ({
        name: r.name.slice(0, 48),
        cost: r.cost,
        old: r.oldPrice,
        raw: r.rawTarget,
        neu: r.newPrice,
        pct: r.marginPct,
      }))
    );
  }

  const outPath = join(process.cwd(), "scripts", "db", "_repricing-report.json");
  writeFileSync(
    outPath,
    JSON.stringify(
      {
        generatedAt: new Date().toISOString(),
        apply,
        xlsxPath,
        summary: {
          products: products.length,
          matched,
          skippedNoSku,
          skippedNoCost,
          updatedCost,
          updatedPrice,
          unchanged,
          byBucket,
        },
        rows: report,
      },
      null,
      2
    )
  );
  console.log(`\n[repricing] Reporte: ${outPath}`);

  await client.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
