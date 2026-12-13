import "server-only";
import type { InventoryMode } from "@/modules/inventory/inventoryMode";

export type { InventoryMode };

/** Dual inventory mode. Default local keeps demos working without Eleventa sync. */
export function getInventoryMode(): InventoryMode {
  const raw = (process.env.INVENTORY_MODE ?? "local").trim().toLowerCase();
  return raw === "eleventa" ? "eleventa" : "local";
}

export function isEleventaInventoryMode(): boolean {
  return getInventoryMode() === "eleventa";
}
