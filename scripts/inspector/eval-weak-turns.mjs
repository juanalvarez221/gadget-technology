#!/usr/bin/env node
/**
 * Evaluación semanal de weak turns del Inspector.
 *
 * Agrupa fallos (stock, fase, alucinación, compare, gaps de RAG) y escribe
 * un reporte Markdown para ajustar system prompt / knowledge notes.
 *
 *   npm run inspector:eval-weak-turns
 *   npm run inspector:eval-weak-turns -- --days 14
 */
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const daysArg = process.argv.find((a) => a.startsWith("--days="));
const days = daysArg ? Number(daysArg.split("=")[1]) : 7;
const windowDays = Number.isFinite(days) && days > 0 ? Math.floor(days) : 7;

const { loadWeakTurnsForEval, loadOpenKnowledgeGaps } = await import(
  "../../src/modules/inspector/evaluationPersistence.server.ts"
);

const grouped = await loadWeakTurnsForEval(windowDays);
const gaps = await loadOpenKnowledgeGaps();

const lines = [
  `# Inspector — evaluación de weak turns (${windowDays} días)`,
  ``,
  `Generado: ${new Date().toISOString()}`,
  ``,
  `## Fallos por categoría`,
  ``,
];

if (grouped.length === 0) {
  lines.push("_Sin filas en Postgres (¿corriste `npm run db:migrate`?). Revisá también `data/inspector-weak-turns.jsonl`._", "");
} else {
  lines.push("| Categoría | Tema | Hits | Ejemplo |", "|---|---|---:|---|");
  for (const row of grouped) {
    const sample = (row.sample ?? "").replace(/\|/g, "\\|").slice(0, 80);
    lines.push(
      `| ${row.failure_kind} | ${row.topic_key ?? "—"} | ${row.hit_count} | ${sample} |`
    );
  }
  lines.push("");
}

lines.push("## Gaps de conocimiento (Necesita contexto)", "");
if (gaps.length === 0) {
  lines.push("_No hay gaps abiertos._", "");
} else {
  for (const gap of gaps) {
    lines.push(
      `- **${gap.topic_key}** (${gap.hit_count} hits) — ${(gap.last_user_snippet ?? "").slice(0, 120)}`
    );
  }
  lines.push("");
  lines.push(
    "Alimentá un gap con: `npm run inspector:knowledge -- --topic \"<topic_key>\" --body \"hecho verificable\"`"
  );
  lines.push("");
}

lines.push("## Acciones sugeridas", "");
lines.push("- `hallucination`: endurecer slugs en herramientas / reintento silencioso (ya sanitiza el contrato).");
lines.push("- `no_stock`: no inventar reposición; ofrecer alternativa vendible o handoff.");
lines.push("- `phase_logic` / `discovery_incomplete`: ajustar system prompt de fases.");
lines.push("- `no_catalog_match`: alimentar `inspector_knowledge_notes` o ficha CMS.");
lines.push("- `ambiguous_compare`: exigir par ancla antes de comparar.");
lines.push("");

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const outDir = path.join(root, "data", "inspector-eval-reports");
await mkdir(outDir, { recursive: true });
const stamp = new Date().toISOString().slice(0, 10);
const outPath = path.join(outDir, `weak-turns-${stamp}.md`);
await writeFile(outPath, `${lines.join("\n")}\n`, "utf8");

console.log(lines.join("\n"));
console.log(`\n[inspector:eval] wrote ${outPath}`);
