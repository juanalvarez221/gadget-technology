/**
 * Catalog form state for useActionState. Kept outside `"use server"` modules
 * because those may only export async functions.
 */

export interface CatalogActionState {
  status: "idle" | "success" | "error";
  message?: string;
  slug?: string;
}

export const INITIAL_CATALOG_ACTION_STATE: CatalogActionState = {
  status: "idle",
};
