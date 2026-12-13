/**
 * Eleventa sync form state. Kept outside `"use server"` modules.
 */

export type EleventaSyncActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_ELEVENTA_SYNC_STATE: EleventaSyncActionState = {
  status: "idle",
};
