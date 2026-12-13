/**
 * Login form state for useActionState. Kept outside `"use server"` modules
 * because those may only export async functions.
 */

export interface LoginFormState {
  status: "idle" | "error";
  message?: string;
}

export const INITIAL_LOGIN_STATE: LoginFormState = { status: "idle" };
