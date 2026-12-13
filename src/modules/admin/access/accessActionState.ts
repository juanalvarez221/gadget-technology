/**
 * Access form state for useActionState. Kept outside `"use server"` modules
 * because those may only export async functions.
 */

export interface AccessActionState {
  status: "idle" | "success" | "error";
  message?: string;
}

export const INITIAL_ACCESS_ACTION_STATE: AccessActionState = {
  status: "idle",
};
