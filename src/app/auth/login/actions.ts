"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { hasSupabaseAuthEnv } from "@/lib/env.server";
import { signInWithPassword } from "@/lib/auth/session.server";
import { checkLoginThrottle } from "@/lib/auth/loginRateLimit.server";

const LoginSchema = z.object({
  email: z.string().trim().min(1).max(254).email(),
  password: z.string().min(8).max(200),
  next: z.string().optional(),
});

export interface LoginFormState {
  status: "idle" | "error";
  message?: string;
}

export const INITIAL_LOGIN_STATE: LoginFormState = { status: "idle" };

/** Only in-app dashboard paths are accepted, which blocks open redirects. */
function safeNext(value: unknown): string {
  if (typeof value !== "string") return "/dashboard";
  if (!value.startsWith("/dashboard")) return "/dashboard";
  if (value.startsWith("//")) return "/dashboard";
  return value;
}

async function clientIp(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return store.get("x-real-ip")?.trim() || "unknown";
}

export async function loginAction(
  _previous: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  const parsed = LoginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Revisá el correo y una contraseña de al menos 8 caracteres.",
    };
  }

  if (!hasSupabaseAuthEnv()) {
    return {
      status: "error",
      message:
        "El acceso administrativo no está configurado en este entorno. Contactá al responsable técnico.",
    };
  }

  const throttle = await checkLoginThrottle({
    ip: await clientIp(),
    email: parsed.data.email,
  });
  if (!throttle.allowed) {
    return {
      status: "error",
      message: `Demasiados intentos. Probá de nuevo en ${throttle.retryAfterSec} segundos.`,
    };
  }

  const result = await signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (!result.ok) {
    if (result.reason === "email_not_confirmed") {
      return {
        status: "error",
        message: "Tu correo todavía no está confirmado. Revisá tu bandeja de entrada.",
      };
    }
    if (result.reason === "auth_unavailable") {
      return {
        status: "error",
        message: "El servicio de autenticación no está disponible en este momento.",
      };
    }
    // Same copy for wrong email and wrong password: no account enumeration.
    return { status: "error", message: "Credenciales incorrectas." };
  }

  redirect(safeNext(parsed.data.next));
}
