import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { getSupabaseAdmin } from "@/lib/db/client.server";
import type { Json } from "@/lib/db/database.types";
import { hasSupabaseAdminEnv, hasSupabaseAuthEnv } from "@/lib/env.server";
import { getSessionUser, type SessionUser } from "@/lib/auth/session.server";
import {
  can,
  canEvery,
  parseRoles,
  permissionsForRoles,
  roleLabel,
  type AppRole,
  type Permission,
} from "@/lib/auth/permissions";

/**
 * Authorization resolved server-side, next to the data.
 *
 * Identity comes from `auth.getUser()` (verified against the auth server) and
 * roles come from `public.user_roles`. The service-role client is used for that
 * single lookup because `user_roles` RLS is admin-only, so a support or viewer
 * account cannot read even its own rows; the query is always scoped to the
 * authenticated user id. Nothing here trusts client input.
 */

export interface Actor {
  id: string;
  email: string | null;
  displayName: string | null;
  roles: AppRole[];
  permissions: Permission[];
  roleLabel: string;
}

export type AuthorizationFailure =
  | "unauthenticated"
  | "forbidden"
  | "auth_unavailable";

export type AuthorizationResult =
  | { ok: true; actor: Actor }
  | { ok: false; reason: AuthorizationFailure; actor: Actor | null };

async function loadRoles(userId: string): Promise<AppRole[]> {
  if (!hasSupabaseAdminEnv()) return [];
  try {
    const { data, error } = await getSupabaseAdmin()
      .from("user_roles")
      .select("role")
      .eq("user_id", userId);
    if (error || !data) return [];
    return parseRoles(data.map((row) => row.role));
  } catch {
    return [];
  }
}

function toActor(user: SessionUser, roles: AppRole[]): Actor {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName ?? user.email,
    roles,
    permissions: permissionsForRoles(roles),
    roleLabel: roleLabel(roles),
  };
}

/** Current authenticated actor with roles, memoized per render pass. */
export const getActor = cache(async (): Promise<Actor | null> => {
  const user = await getSessionUser();
  if (!user) return null;
  return toActor(user, await loadRoles(user.id));
});

export function loginPath(next?: string): string {
  if (!next || !next.startsWith("/dashboard")) return "/auth/login";
  return `/auth/login?next=${encodeURIComponent(next)}`;
}

/** Non-throwing check for Server Actions and Route Handlers. */
export async function checkPermission(
  permission: Permission
): Promise<AuthorizationResult> {
  if (!hasSupabaseAuthEnv()) {
    return { ok: false, reason: "auth_unavailable", actor: null };
  }
  const actor = await getActor();
  if (!actor) return { ok: false, reason: "unauthenticated", actor: null };
  if (!can(actor.roles, permission)) {
    return { ok: false, reason: "forbidden", actor };
  }
  return { ok: true, actor };
}

/** Redirects unauthenticated visitors to the login page. */
export async function requireActor(next?: string): Promise<Actor> {
  const actor = await getActor();
  if (!actor) redirect(loginPath(next));
  return actor;
}

/**
 * Requires a single permission. Unauthenticated → login. Authenticated but
 * unauthorized → back to the dashboard root (which every role can view) with a
 * `denied` marker so the UI can explain what happened.
 */
export async function requirePermission(
  permission: Permission,
  next?: string
): Promise<Actor> {
  const actor = await requireActor(next);
  if (!can(actor.roles, permission)) {
    redirect(`/dashboard?denied=${encodeURIComponent(permission)}`);
  }
  return actor;
}

export function actorCan(actor: Actor | null, permission: Permission): boolean {
  return actor ? can(actor.roles, permission) : false;
}

export function actorCanEvery(
  actor: Actor | null,
  permissions: readonly Permission[]
): boolean {
  return actor ? canEvery(actor.roles, permissions) : false;
}

/**
 * Append-only audit trail for privileged mutations. Failures are swallowed:
 * losing a log line must never break the operation the user asked for.
 */
export async function recordAuditLog(entry: {
  actorId: string | null;
  action: string;
  tableName: string;
  rowId?: string | null;
  before?: Json | null;
  after?: Json | null;
}): Promise<void> {
  if (!hasSupabaseAdminEnv()) return;
  try {
    await getSupabaseAdmin()
      .from("audit_logs")
      .insert({
        actor_id: entry.actorId,
        action: entry.action,
        table_name: entry.tableName,
        row_id: entry.rowId ?? null,
        before_data: entry.before ?? null,
        after_data: entry.after ?? null,
      });
  } catch {
    // Audit logging is best-effort.
  }
}
