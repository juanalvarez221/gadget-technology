/**
 * Inventory form state for useActionState. Kept outside `"use server"` modules
 * because those may only export async functions.
 */

import type { InventoryImportPreview } from "@/modules/admin/inventory/inventoryImportTypes";

export interface InventoryActionState {
  status: "idle" | "success" | "error";
  message?: string;
  slug?: string;
  preview?: InventoryImportPreview;
  token?: string;
}

export const INITIAL_INVENTORY_ACTION_STATE: InventoryActionState = {
  status: "idle",
};
