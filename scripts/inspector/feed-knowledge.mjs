#!/usr/bin/env node
/**
 * Alimenta una nota de conocimiento del Inspector.
 * Se inyecta en el siguiente turno (archivo JSON + Postgres si hay DATABASE_URL).
 *
 *   npm run inspector:knowledge -- --topic "baterias-thinkpad" --body "No son un portátil; van a accesorios."
 */
const topicArg = process.argv.find((a) => a.startsWith("--topic="));
const bodyArg = process.argv.find((a) => a.startsWith("--body="));

function readFlag(prefix, raw) {
  if (!raw) return "";
  return raw.slice(prefix.length).trim();
}

const topic = readFlag("--topic=", topicArg);
const body = readFlag("--body=", bodyArg);

if (!topic || !body) {
  console.error(
    "Uso: npm run inspector:knowledge -- --topic=\"clave\" --body=\"hecho verificable\""
  );
  process.exit(1);
}

const { feedKnowledgeNote } = await import(
  "../../src/modules/inspector/knowledge.server.ts"
);

const result = await feedKnowledgeNote({ topic, body });
console.log(`[inspector:knowledge] fed topic=${result.topicKey}`);
