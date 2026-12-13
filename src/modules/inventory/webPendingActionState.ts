/**
 * Web-pending form state. Kept outside `"use server"` modules.
 */

export type WebPendingActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_WEB_PENDING_ACTION_STATE: WebPendingActionState = {
  status: "idle",
};
