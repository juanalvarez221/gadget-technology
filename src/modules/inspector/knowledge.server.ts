/**
 * Notas de conocimiento del operador → se inyectan en el prompt del Inspector.
 * Fuente: Postgres (producción) + data/inspector-knowledge.json (dev / fallback).
 */
import "server-only";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import path from "node:path";
import { dbExecute, dbQuery } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";

function slugify(input: string): string {
  return input
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

const FILE_REL = path.join("data", "inspector-knowledge.json");

export interface KnowledgeNote {
  topicKey: string;
  body: string;
  updatedAt: string;
}

interface KnowledgeFile {
  notes: KnowledgeNote[];
}

function filePath(): string {
  return path.join(process.cwd(), FILE_REL);
}

function normalizeTopic(topic: string): string {
  return slugify(topic).slice(0, 80) || "general";
}

async function readFileNotes(): Promise<KnowledgeNote[]> {
  try {
    const raw = await readFile(filePath(), "utf8");
    const parsed = JSON.parse(raw) as KnowledgeFile;
    if (!Array.isArray(parsed.notes)) return [];
    return parsed.notes.filter(
      (n) => n && typeof n.topicKey === "string" && typeof n.body === "string"
    );
  } catch {
    return [];
  }
}

async function writeFileNotes(notes: KnowledgeNote[]): Promise<void> {
  await mkdir(path.dirname(filePath()), { recursive: true });
  const payload: KnowledgeFile = { notes };
  await writeFile(filePath(), `${JSON.stringify(payload, null, 2)}\n`, "utf8");
}

async function readDbNotes(): Promise<KnowledgeNote[]> {
  if (!hasDatabaseEnv()) return [];
  try {
    const rows = await dbQuery<{ topic_key: string; body: string; updated_at: string }>(
      `SELECT topic_key, body, updated_at::text
         FROM public.inspector_knowledge_notes
        WHERE active = true
        ORDER BY updated_at DESC
        LIMIT 40`
    );
    return rows.map((row) => ({
      topicKey: row.topic_key,
      body: row.body,
      updatedAt: row.updated_at,
    }));
  } catch {
    return [];
  }
}

/** Líneas listas para el bloque de herramientas (máx. 12). */
export async function loadKnowledgeLinesForPrompt(): Promise<string[]> {
  const [fileNotes, dbNotes] = await Promise.all([readFileNotes(), readDbNotes()]);
  const byTopic = new Map<string, string>();
  for (const note of fileNotes) {
    byTopic.set(note.topicKey, `${note.topicKey}: ${note.body}`);
  }
  for (const note of dbNotes) {
    byTopic.set(note.topicKey, `${note.topicKey}: ${note.body}`);
  }
  return [...byTopic.values()].slice(0, 12);
}

export async function feedKnowledgeNote(input: {
  topic: string;
  body: string;
}): Promise<{ topicKey: string }> {
  const topicKey = normalizeTopic(input.topic);
  const body = input.body.trim().slice(0, 2000);
  if (!body) {
    throw new Error("El cuerpo de la nota no puede estar vacío");
  }

  const note: KnowledgeNote = {
    topicKey,
    body,
    updatedAt: new Date().toISOString(),
  };

  const existing = await readFileNotes();
  const next = [
    note,
    ...existing.filter((row) => row.topicKey !== topicKey),
  ].slice(0, 80);
  await writeFileNotes(next);

  if (hasDatabaseEnv()) {
    await dbExecute(
      `INSERT INTO public.inspector_knowledge_notes (topic_key, body, active)
       VALUES ($1, $2, true)
       ON CONFLICT (topic_key) DO UPDATE SET
         body = EXCLUDED.body,
         active = true,
         updated_at = now()`,
      [topicKey, body]
    );
    await dbExecute(
      `UPDATE public.inspector_knowledge_gaps
          SET status = 'fed', updated_at = now()
        WHERE topic_key = $1`,
      [topicKey]
    );
  }

  return { topicKey };
}
