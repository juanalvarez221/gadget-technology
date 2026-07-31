"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import { logger } from "@/lib/observability/logger";
import {
  loginCredentialsSchema,
  LOGIN_FAILURE_MESSAGE,
  safeDashboardNext,
} from "@/lib/auth/loginCredentials";
import {
  authFailureDelay,
  clearLoginFailures,
  getLoginLockoutStatus,
  honeypotTriggered,
  recordLoginFailure,
} from "@/lib/auth/loginGuard.server";
import { checkLoginThrottle } from "@/lib/auth/loginRateLimit.server";
import {
  signInWithPassword,
  signOutCurrentSession,
} from "@/lib/auth/session.server";

/**
 * Ops login. Opaque failures only — no user enumeration, no config leakage.
 * Passwords are verified and hashed exclusively by `session.server.ts`
 * (argon2); this action never persists credentials.
 */

export interface LoginFormState {
  status: "idle" | "error";
  message?: string;
}

export const INITIAL_LOGIN_STATE: LoginFormState = { status: "idle" };

async function clientIp(): Promise<string> {
  const store = await headers();
  const forwarded = store.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0]?.trim() ?? "unknown";
  return store.get("x-real-ip")?.trim() || "unknown";
}

async function userHasOpsRole(userId: string): Promise<boolean> {
  if (!hasDatabaseEnv()) return false;
  try {
    const { data, error } = await getDb()
      .from<Array<{ role: string }>>("user_roles")
      .select("role")
      .eq("user_id", userId)
      .limit(1);
    if (error || !data) return false;
    return data.length > 0;
  } catch {
    return false;
  }
}

async function deny(): Promise<LoginFormState> {
  await authFailureDelay();
  return { status: "error", message: LOGIN_FAILURE_MESSAGE };
}

export async function loginAction(
  _previous: LoginFormState,
  formData: FormData
): Promise<LoginFormState> {
  // Honeypot: bots fill hidden fields. Fail closed with the same message.
  if (honeypotTriggered(formData.get("company"))) {
    logger.warn("auth.login_honeypot");
    return deny();
  }

  const parsed = loginCredentialsSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
    next: formData.get("next") ?? undefined,
    company: formData.get("company") ?? undefined,
  });

  if (!parsed.success) {
    return deny();
  }

  if (!hasDatabaseEnv()) {
    return deny();
  }

  const email = parsed.data.email;
  const ip = await clientIp();

  const lockout = await getLoginLockoutStatus(email);
  if (lockout.locked) {
    logger.warn("auth.login_locked", { ipHash: ip.slice(0, 8) });
    return deny();
  }

  const throttle = await checkLoginThrottle({ ip, email });
  if (!throttle.allowed) {
    logger.warn("auth.login_throttled", { ipHash: ip.slice(0, 8) });
    return deny();
  }

  const result = await signInWithPassword({
    email,
    password: parsed.data.password,
  });

  if (!result.ok) {
    await recordLoginFailure(email);
    logger.warn("auth.login_failed", { reason: result.reason });
    return deny();
  }

  // Auth alone is not enough: ops requires an assigned role.
  const allowed = await userHasOpsRole(result.user.id);
  if (!allowed) {
    await signOutCurrentSession();
    await recordLoginFailure(email);
    logger.warn("auth.login_denied_no_role");
    return deny();
  }

  await clearLoginFailures(email);
  redirect(safeDashboardNext(parsed.data.next));
}
