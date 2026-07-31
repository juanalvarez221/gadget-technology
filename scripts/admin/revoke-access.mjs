#!/usr/bin/env node
/**
 * Revoca el acceso al panel admin de una cuenta.
 *
 * Uso:
 *   node --env-file=.env scripts/admin/revoke-access.mjs --email ops@gadget.co
 *   node --env-file=.env scripts/admin/revoke-access.mjs --email a@b.co --role support
 *   node --env-file=.env scripts/admin/revoke-access.mjs --email a@b.co --ban
 *
 * Quitar roles basta para cerrar el acceso (se releen en cada request).
 * `--ban` además bloquea el refresh de tokens. `--unban` lo revierte.
 * No borra la cuenta ni su historial.
 */
import { createClient } from "@supabase/supabase-js";

const VALID_ROLES = ["admin", "catalog_manager", "support", "viewer"];
const BAN_DURATION = "876000h"; // ~100 years

function parseArgs(argv) {
  const args = {};
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[i + 1];
    if (next === undefined || next.startsWith("--")) {
      args[key] = true;
    } else {
      args[key] = next;
      i += 1;
    }
  }
  return args;
}

function required(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`Missing env ${name}`);
  return value;
}

function fail(message) {
  console.error(`[revoke-access] ${message}`);
  process.exit(1);
}

async function findUserByEmail(sb, email) {
  const target = email.toLowerCase();
  const perPage = 200;
  for (let page = 1; page <= 50; page += 1) {
    const { data, error } = await sb.auth.admin.listUsers({ page, perPage });
    if (error) throw error;
    const match = data.users.find((user) => user.email?.toLowerCase() === target);
    if (match) return match;
    if (data.users.length < perPage) return null;
  }
  return null;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const email = typeof args.email === "string" ? args.email.trim().toLowerCase() : "";
  const role = typeof args.role === "string" ? args.role : null;

  if (!email || !email.includes("@")) {
    fail("Pass a valid --email");
  }
  if (role && !VALID_ROLES.includes(role)) {
    fail(`--role must be one of: ${VALID_ROLES.join(", ")}`);
  }

  const sb = createClient(
    required("NEXT_PUBLIC_SUPABASE_URL"),
    required("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  const user = await findUserByEmail(sb, email);
  if (!user) fail(`No auth user found for ${email}`);

  const { data: before, error: readError } = await sb
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  if (readError) fail(`Could not read roles: ${readError.message}`);

  const existing = (before ?? []).map((row) => row.role);
  if (existing.length === 0) {
    console.log(`[revoke-access] ${email} had no roles assigned`);
  } else {
    let query = sb.from("user_roles").delete().eq("user_id", user.id);
    if (role) query = query.eq("role", role);
    const { error: deleteError } = await query;
    if (deleteError) fail(`Could not revoke roles: ${deleteError.message}`);
    console.log(
      role
        ? `[revoke-access] removed role "${role}" from ${email}`
        : `[revoke-access] removed all roles from ${email}`
    );
  }

  if (args.ban || args.unban) {
    const { error: banError } = await sb.auth.admin.updateUserById(user.id, {
      ban_duration: args.unban ? "none" : BAN_DURATION,
    });
    if (banError) fail(`Could not update ban state: ${banError.message}`);
    console.log(
      args.unban
        ? `[revoke-access] lifted ban for ${email}`
        : `[revoke-access] banned ${email}; refresh tokens will stop working`
    );
  }

  const { error: auditError } = await sb.from("audit_logs").insert({
    actor_id: null,
    action: args.unban ? "role.unban" : "role.revoke",
    table_name: "user_roles",
    row_id: user.id,
    before_data: { roles: existing },
    after_data: {
      revoked: role ?? "all",
      banned: Boolean(args.ban) && !args.unban,
      source: "scripts/admin/revoke-access.mjs",
    },
  });
  if (auditError) {
    console.warn(`[revoke-access] audit log failed: ${auditError.message}`);
  }

  const { data: after } = await sb
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);
  const remaining = (after ?? []).map((row) => row.role);
  console.log(
    `[revoke-access] remaining roles: ${remaining.length ? remaining.join(", ") : "none"}`
  );
}

main().catch((error) => {
  console.error("[revoke-access] failed:", error.message ?? error);
  process.exit(1);
});
