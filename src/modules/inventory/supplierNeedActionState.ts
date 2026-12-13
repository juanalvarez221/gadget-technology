/**
 * Supplier-need form state. Kept outside `"use server"` modules.
 */

export type SupplierNeedActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_SUPPLIER_NEED_ACTION_STATE: SupplierNeedActionState = {
  status: "idle",
};
