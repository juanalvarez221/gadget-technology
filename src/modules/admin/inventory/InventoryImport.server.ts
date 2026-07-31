import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { dbQuery } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { recordAuditLog } from "@/lib/auth/authorize.server";
import {
  applyDelta,
  INVENTORY_IMPORT_LIMITS,
  validateOnHandAgainstReserved,
  type InventoryImportMode,
  type InventoryImportRawRow,
} from "@/modules/admin/inventory/inventoryMath";
import { parseInventorySource } from "@/modules/admin/inventory/inventoryImportParse.server";
import {
  setInventoryOnHand,
  type InventoryWriteResult,
} from "@/modules/admin/inventory/InventoryService.server";

export interface InventoryImportPreviewRow {
  sourceRow: number;
  key: string;
  keyKind: InventoryImportRawRow["keyKind"];
  mode: InventoryImportMode;
  quantity: number;
  slug: string | null;
  name: string | null;
  currentOnHand: number | null;
  reserved: number | null;
  nextOnHand: number | null;
  status: "ok" | "error";
  message?: string;
}

export interface InventoryImportPreview {
  token: string;
  format: string;
  mode: InventoryImportMode;
  total: number;
  okCount: number;
  errorCount: number;
  rows: InventoryImportPreviewRow[];
  expiresAt: string;
}

type ProductMatch = {
  id: string;
  slug: string;
  name: string;
  sku: string | null;
  on_hand: number | null;
  reserved: number | null;
};

/** Short-lived preview tokens (in-memory). Production multi-instance: replace with Redis. */
const previewStore = new Map<
  string,
  { actorId: string; preview: InventoryImportPreview; expires: number }
>();

const PREVIEW_TTL_MS = 15 * 60 * 1000;

function purgeExpiredPreviews() {
  const now = Date.now();
  for (const [key, value] of previewStore) {
    if (value.expires <= now) previewStore.delete(key);
  }
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

async function loadProductIndex(): Promise<{
  bySlug: Map<string, ProductMatch>;
  bySku: Map<string, ProductMatch>;
}> {
  const rows = await dbQuery<ProductMatch>(
    `SELECT p.id, p.slug, p.name, p.sku,
            il.on_hand, il.reserved
     FROM public.products p
     LEFT JOIN public.inventory_levels il ON il.product_id = p.id
     WHERE p.status = 'active'`
  );
  const bySlug = new Map<string, ProductMatch>();
  const bySku = new Map<string, ProductMatch>();
  for (const row of rows) {
    bySlug.set(row.slug.toLowerCase(), row);
    if (row.sku) bySku.set(row.sku.toLowerCase(), row);
  }
  return { bySlug, bySku };
}

function resolveProduct(
  raw: InventoryImportRawRow,
  index: { bySlug: Map<string, ProductMatch>; bySku: Map<string, ProductMatch> }
): ProductMatch | null {
  const key = raw.key.toLowerCase();
  if (raw.keyKind === "sku") return index.bySku.get(key) ?? index.bySlug.get(key) ?? null;
  if (raw.keyKind === "slug") return index.bySlug.get(key) ?? index.bySku.get(key) ?? null;
  return index.bySlug.get(key) ?? index.bySku.get(key) ?? null;
}

function buildPreviewRow(
  raw: InventoryImportRawRow,
  product: ProductMatch | null
): InventoryImportPreviewRow {
  if (!product) {
    return {
      sourceRow: raw.sourceRow,
      key: raw.key,
      keyKind: raw.keyKind,
      mode: raw.mode,
      quantity: raw.quantity,
      slug: null,
      name: null,
      currentOnHand: null,
      reserved: null,
      nextOnHand: null,
      status: "error",
      message: "Producto no encontrado (slug/SKU).",
    };
  }

  const current = product.on_hand ?? 0;
  const reserved = product.reserved ?? 0;
  let next: number;

  if (raw.mode === "delta") {
    const deltaResult = applyDelta(current, reserved, raw.quantity);
    if (!deltaResult.ok) {
      return {
        sourceRow: raw.sourceRow,
        key: raw.key,
        keyKind: raw.keyKind,
        mode: raw.mode,
        quantity: raw.quantity,
        slug: product.slug,
        name: product.name,
        currentOnHand: current,
        reserved,
        nextOnHand: null,
        status: "error",
        message:
          deltaResult.reason === "below_reserved"
            ? `Quedaría bajo lo reservado (${reserved}).`
            : "Ajuste inválido.",
      };
    }
    next = deltaResult.next;
  } else {
    const err = validateOnHandAgainstReserved(raw.quantity, reserved);
    if (err) {
      return {
        sourceRow: raw.sourceRow,
        key: raw.key,
        keyKind: raw.keyKind,
        mode: raw.mode,
        quantity: raw.quantity,
        slug: product.slug,
        name: product.name,
        currentOnHand: current,
        reserved,
        nextOnHand: null,
        status: "error",
        message:
          err === "below_reserved"
            ? `No puede ser menor a lo reservado (${reserved}).`
            : "Cantidad inválida.",
      };
    }
    next = raw.quantity;
  }

  return {
    sourceRow: raw.sourceRow,
    key: raw.key,
    keyKind: raw.keyKind,
    mode: raw.mode,
    quantity: raw.quantity,
    slug: product.slug,
    name: product.name,
    currentOnHand: current,
    reserved,
    nextOnHand: next,
    status: "ok",
  };
}

export async function previewInventoryImport(input: {
  actorId: string;
  text?: string;
  file?: { buffer: Buffer; filename: string; mime: string };
  defaultMode: InventoryImportMode;
}): Promise<
  | { ok: true; preview: InventoryImportPreview; token: string }
  | { ok: false; message: string }
> {
  if (!hasDatabaseEnv()) {
    return { ok: false, message: "La base operativa no está configurada." };
  }

  let parsed: Awaited<ReturnType<typeof parseInventorySource>>;
  try {
    parsed = await parseInventorySource({
      text: input.text,
      file: input.file,
      defaultMode: input.defaultMode,
    });
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "No se pudo leer el archivo.",
    };
  }

  if (parsed.rows.length === 0) {
    return {
      ok: false,
      message:
        "Sin filas válidas. Usá columnas slug/sku + on_hand (o delta) en CSV, Excel o JSON.",
    };
  }

  if (parsed.rows.length > INVENTORY_IMPORT_LIMITS.maxRows) {
    return {
      ok: false,
      message: `Máximo ${INVENTORY_IMPORT_LIMITS.maxRows} filas por importación.`,
    };
  }

  const index = await loadProductIndex();
  const previewRows = parsed.rows.map((raw) =>
    buildPreviewRow(raw, resolveProduct(raw, index))
  );

  const token = randomBytes(24).toString("base64url");
  const preview: InventoryImportPreview = {
    token,
    format: parsed.format,
    mode: input.defaultMode,
    total: previewRows.length,
    okCount: previewRows.filter((r) => r.status === "ok").length,
    errorCount: previewRows.filter((r) => r.status === "error").length,
    rows: previewRows.slice(0, 200),
    expiresAt: new Date(Date.now() + PREVIEW_TTL_MS).toISOString(),
  };

  purgeExpiredPreviews();
  previewStore.set(hashToken(token), {
    actorId: input.actorId,
    preview: { ...preview, rows: previewRows },
    expires: Date.now() + PREVIEW_TTL_MS,
  });

  return { ok: true, preview, token };
}

export async function commitInventoryImport(input: {
  actorId: string;
  token: string;
}): Promise<
  | {
      ok: true;
      applied: number;
      failed: Array<{ key: string; message: string }>;
    }
  | { ok: false; message: string }
> {
  purgeExpiredPreviews();
  const entry = previewStore.get(hashToken(input.token));
  if (!entry || entry.expires <= Date.now()) {
    return {
      ok: false,
      message: "La vista previa expiró. Volvé a cargar el archivo.",
    };
  }
  if (entry.actorId !== input.actorId) {
    return { ok: false, message: "Esta importación pertenece a otra sesión." };
  }

  // One-time use
  previewStore.delete(hashToken(input.token));

  const applicable = entry.preview.rows.filter(
    (r) => r.status === "ok" && r.slug && r.nextOnHand !== null
  );

  let applied = 0;
  const failed: Array<{ key: string; message: string }> = [];

  for (const row of applicable) {
    const result: InventoryWriteResult = await setInventoryOnHand({
      productSlug: row.slug!,
      onHand: row.nextOnHand!,
      actorId: input.actorId,
    });
    if (result.ok) applied += 1;
    else failed.push({ key: row.key, message: result.message });
  }

  await recordAuditLog({
    actorId: input.actorId,
    action: "inventory.import_commit",
    tableName: "inventory_levels",
    after: {
      format: entry.preview.format,
      applied,
      failed: failed.length,
      total: entry.preview.total,
    },
  });

  return { ok: true, applied, failed };
}

export async function listInventoryTemplateRows(): Promise<
  Array<{ slug: string; sku: string | null; name: string; onHand: number }>
> {
  if (!hasDatabaseEnv()) return [];
  return dbQuery<{
    slug: string;
    sku: string | null;
    name: string;
    onHand: number;
  }>(
    `SELECT p.slug, p.sku, p.name, COALESCE(il.on_hand, 0)::int AS "onHand"
     FROM public.products p
     LEFT JOIN public.inventory_levels il ON il.product_id = p.id
     WHERE p.status = 'active'
     ORDER BY p.slug`
  );
}
