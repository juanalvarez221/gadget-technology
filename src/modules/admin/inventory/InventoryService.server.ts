import "server-only";
import { getDb } from "@/lib/db/client.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { recordAuditLog } from "@/lib/auth/authorize.server";
import {
  parseInventoryCsv,
  validateOnHandAgainstReserved,
  type InventoryMathError,
} from "@/modules/admin/inventory/inventoryMath";

export type InventoryWriteFailure =
  | InventoryMathError
  | "db_unavailable"
  | "not_found"
  | "db_error";

export type InventoryWriteResult =
  | {
      ok: true;
      slug: string;
      onHand: number;
      reserved: number;
      available: number;
    }
  | { ok: false; reason: InventoryWriteFailure; message: string };

function messageFor(reason: InventoryWriteFailure): string {
  switch (reason) {
    case "invalid_on_hand":
      return "La cantidad debe ser un entero mayor o igual a cero.";
    case "below_reserved":
      return "No podés bajar el stock por debajo de las unidades ya reservadas.";
    case "invalid_delta":
      return "El ajuste debe ser un entero.";
    case "db_unavailable":
      return "La base operativa no está configurada.";
    case "not_found":
      return "No encontramos ese producto en inventario.";
    case "db_error":
      return "No se pudo guardar el inventario. Probá de nuevo.";
  }
}

async function resolveProductId(slug: string): Promise<string | null> {
  const { data, error } = await getDb()
    .from("products")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();
  if (error || !data) return null;
  return data.id;
}

/**
 * Sets absolute on_hand for a product. Never reduces reserved.
 * Uses the service-role client after the caller has checked inventory:write.
 */
export async function setInventoryOnHand(input: {
  productSlug: string;
  onHand: number;
  actorId: string;
}): Promise<InventoryWriteResult> {
  if (!hasDatabaseEnv()) {
    return {
      ok: false,
      reason: "db_unavailable",
      message: messageFor("db_unavailable"),
    };
  }

  const productId = await resolveProductId(input.productSlug);
  if (!productId) {
    return { ok: false, reason: "not_found", message: messageFor("not_found") };
  }

  const admin = getDb();
  const { data: current, error: readError } = await admin
    .from("inventory_levels")
    .select("on_hand, reserved")
    .eq("product_id", productId)
    .maybeSingle();

  if (readError) {
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }

  const reserved = current?.reserved ?? 0;
  const mathError = validateOnHandAgainstReserved(input.onHand, reserved);
  if (mathError) {
    return { ok: false, reason: mathError, message: messageFor(mathError) };
  }

  const before = current
    ? { on_hand: current.on_hand, reserved: current.reserved }
    : null;

  const { data: updated, error: writeError } = await admin
    .from("inventory_levels")
    .upsert(
      {
        product_id: productId,
        on_hand: input.onHand,
        reserved,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "product_id" }
    )
    .select("on_hand, reserved")
    .single();

  if (writeError || !updated) {
    return { ok: false, reason: "db_error", message: messageFor("db_error") };
  }

  // Keep Eleventa mirror aligned when editing stock in local/admin mode
  await admin
    .from("inventory_levels")
    .update({
      eleventa_on_hand: updated.on_hand,
      eleventa_synced_at: new Date().toISOString(),
    })
    .eq("product_id", productId);

  await recordAuditLog({
    actorId: input.actorId,
    action: "inventory.set_on_hand",
    tableName: "inventory_levels",
    rowId: productId,
    before,
    after: { on_hand: updated.on_hand, reserved: updated.reserved },
  });

  return {
    ok: true,
    slug: input.productSlug,
    onHand: updated.on_hand,
    reserved: updated.reserved,
    available: Math.max(0, updated.on_hand - updated.reserved),
  };
}

export async function applyInventoryCsv(input: {
  csvText: string;
  actorId: string;
}): Promise<{
  ok: true;
  applied: number;
  failed: Array<{ slug: string; message: string }>;
} | { ok: false; reason: "db_unavailable" | "empty"; message: string }> {
  if (!hasDatabaseEnv()) {
    return {
      ok: false,
      reason: "db_unavailable",
      message: messageFor("db_unavailable"),
    };
  }

  const rows = parseInventoryCsv(input.csvText);
  if (rows.length === 0) {
    return {
      ok: false,
      reason: "empty",
      message: "El CSV no tiene filas válidas. Usá el formato slug,on_hand.",
    };
  }

  let applied = 0;
  const failed: Array<{ slug: string; message: string }> = [];

  for (const row of rows) {
    const result = await setInventoryOnHand({
      productSlug: row.slug,
      onHand: row.onHand,
      actorId: input.actorId,
    });
    if (result.ok) applied += 1;
    else failed.push({ slug: row.slug, message: result.message });
  }

  return { ok: true, applied, failed };
}
