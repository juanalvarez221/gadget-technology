/**
 * Credential shape validation for ops login (no I/O).
 * Rejects junk early so GoTrue never sees malformed payloads.
 */

import { z } from "zod";

const CONTROL_CHARS = /[\u0000-\u001F\u007F]/;

/** RFC-ish email, lowercased, no control characters. */
export const loginEmailSchema = z
  .string()
  .trim()
  .min(3)
  .max(254)
  .refine((v) => !CONTROL_CHARS.test(v), { message: "invalid" })
  .refine((v) => !/\s/.test(v), { message: "invalid" })
  .email()
  .transform((v) => v.toLowerCase());

/**
 * Password: never log. Cap at 72 chars (bcrypt effective limit used by GoTrue).
 * Minimum 12 for ops accounts.
 */
export const loginPasswordSchema = z
  .string()
  .min(12)
  .max(72)
  .refine((v) => !CONTROL_CHARS.test(v), { message: "invalid" });

export const loginCredentialsSchema = z.object({
  email: loginEmailSchema,
  password: loginPasswordSchema,
  next: z.string().max(512).optional(),
  /** Honeypot — must stay empty. */
  company: z.string().max(200).optional(),
});

export type LoginCredentials = z.infer<typeof loginCredentialsSchema>;

/** Only in-app dashboard paths; blocks open redirects. */
export function safeDashboardNext(value: unknown): string {
  if (typeof value !== "string") return "/dashboard";
  const trimmed = value.trim();
  if (!trimmed.startsWith("/dashboard")) return "/dashboard";
  if (trimmed.startsWith("//")) return "/dashboard";
  if (trimmed.includes("\\") || trimmed.includes("@")) return "/dashboard";
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) return "/dashboard";
  return trimmed;
}

/** Single client-facing failure. Same copy for every denied path. */
export const LOGIN_FAILURE_MESSAGE = "No se pudo iniciar sesión.";
