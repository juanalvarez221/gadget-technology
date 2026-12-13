/**
 * Genera SQL de apply desde el reporte local (mismas reglas / buckets).
 * node scripts/db/generate-reprice-sql-from-report.mjs
 */
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

function sqlStr(s) {
  return `'${String(s).replace(/'/g, "''")}'`;
}

const report = JSON.parse(
  readFileSync(join(process.cwd(), "scripts", "db", "_repricing-report.json"), "utf8")
);
const rows = report.rows.filter((r) => r.sku && r.cost > 0 && r.newPrice > 0);

const values = rows
  .map((r) => `(${sqlStr(String(r.sku).toUpperCase())}, ${r.cost}, ${r.newPrice})`)
  .join(",\n  ");

const sql = `-- From report ${report.generatedAt} · ${rows.length} SKUs
BEGIN;

ALTER TABLE public.products
  ADD COLUMN IF NOT EXISTS cost_cop integer;

CREATE TEMP TABLE tmp_reprice (
  sku_key text PRIMARY KEY,
  cost_cop integer NOT NULL,
  sale_cop integer NOT NULL
) ON COMMIT DROP;

INSERT INTO tmp_reprice (sku_key, cost_cop, sale_cop) VALUES
  ${values};

UPDATE public.products p
SET cost_cop = t.cost_cop,
    updated_at = now()
FROM tmp_reprice t
WHERE upper(trim(COALESCE(p.sku, ''))) = t.sku_key
  AND (p.cost_cop IS DISTINCT FROM t.cost_cop);

UPDATE public.product_prices pp
SET valid_to = clock_timestamp(),
    updated_at = now()
FROM public.products p
JOIN tmp_reprice t ON upper(trim(COALESCE(p.sku, ''))) = t.sku_key
WHERE pp.product_id = p.id
  AND pp.valid_to IS NULL
  AND pp.amount_cop IS DISTINCT FROM t.sale_cop;

INSERT INTO public.product_prices (product_id, amount_cop, valid_from, valid_to)
SELECT p.id, t.sale_cop, clock_timestamp() + interval '1 millisecond', NULL
FROM public.products p
JOIN tmp_reprice t ON upper(trim(COALESCE(p.sku, ''))) = t.sku_key
WHERE NOT EXISTS (
  SELECT 1 FROM public.product_prices pp
  WHERE pp.product_id = p.id AND pp.valid_to IS NULL
);

COMMIT;

SELECT COUNT(*) FILTER (WHERE cost_cop IS NOT NULL AND cost_cop > 0) AS with_cost,
       COUNT(*) AS total
FROM public.products;

SELECT p.name, p.sku, p.cost_cop, pp.amount_cop AS sale
FROM public.products p
LEFT JOIN LATERAL (
  SELECT amount_cop FROM public.product_prices
  WHERE product_id = p.id AND valid_to IS NULL
  ORDER BY valid_from DESC LIMIT 1
) pp ON true
WHERE p.name ILIKE '%Astro A40%' OR p.name ILIKE '%Wesdar Bh15%' OR p.name ILIKE '%Gamenote 3.5MM%'
ORDER BY p.name;
`;

const out = join(process.cwd(), "scripts", "db", "_reprice-apply.sql");
writeFileSync(out, sql, "utf8");
console.log(`[sql] ${rows.length} SKUs → ${out}`);
