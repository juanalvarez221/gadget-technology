#!/usr/bin/env node
/**
 * Concede un rol del panel admin a una cuenta interna.
 *
 * Uso:
 *   node --env-file=.env scripts/admin/bootstrap-admin.mjs --email ops@gadget.co
 *   node --env-file=.env scripts/admin/bootstrap-admin.mjs --email a@b.co --role support
 *   node --env-file=.env scripts/admin/bootstrap-admin.mjs --email a@b.co --password '...' --name 'Ana Ops'
 *
 * Crea el usuario de Auth si no existe (email preconfirmado), sincroniza
 * `public.profiles` y hace upsert en `public.user_roles`. Idempotente.
 * Requiere la service role key: solo desde un shell de confianza.
 */
import { createClient } from "@supabase/supabase-js";
import { randomBytes } from "node:crypto";

const VALID_ROLES = ["admin", "catalog_manager", "support", "viewer"];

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
  console.error(`[bootstrap-admin] ${message}`);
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
  const role = typeof args.role === "string" ? args.role : "admin";
  const displayName = typeof args.name === "string" ? args.name : null;

  if (!email || !email.includes("@")) {
    fail("Pass a valid --email");
  }
  if (!VALID_ROLES.includes(role)) {
    fail(`--role must be one of: ${VALID_ROLES.join(", ")}`);
  }

  const sb = createClient(
    required("NEXT_PUBLIC_SUPABASE_URL"),
    required("SUPABASE_SERVICE_ROLE_KEY"),
    { auth: { persistSession: false, autoRefreshToken: false } }
  );

  let user = await findUserByEmail(sb, email);
  let generatedPassword = null;

  if (!user) {
    const password =
      typeof args.password === "string" && args.password.length >= 12
        ? args.password
        : (generatedPassword = randomBytes(18).toString("base64url"));

    const { data, error } = await sb.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: displayName ? { display_name: displayName } : {},
    });
    if (error) fail(`Could not create user: ${error.message}`);
    user = data.user;
    console.log(`[bootstrap-admin] created auth user ${email}`);
  } else {
    console.log(`[bootstrap-admin] found existing auth user ${email}`);
    if (typeof args.password === "string" && args.password.length >= 12) {
      const { error } = await sb.auth.admin.updateUserById(user.id, {
        password: args.password,
      });
      if (error) fail(`Could not update password: ${error.message}`);
      console.log("[bootstrap-admin] password updated");
    }
  }

  const { error: profileError } = await sb.from("profiles").upsert(
    {
      id: user.id,
      email,
      display_name: displayName ?? user.user_metadata?.display_name ?? null,
    },
    { onConflict: "id" }
  );
  if (profileError) fail(`Could not upsert profile: ${profileError.message}`);

  const { error: roleError } = await sb
    .from("user_roles")
    .upsert({ user_id: user.id, role }, { onConflict: "user_id,role" });
  if (roleError) fail(`Could not grant role: ${roleError.message}`);

  const { error: auditError } = await sb.from("audit_logs").insert({
    actor_id: null,
    action: "role.grant",
    table_name: "user_roles",
    row_id: user.id,
    after_data: { role, source: "scripts/admin/bootstrap-admin.mjs" },
  });
  if (auditError) {
    console.warn(`[bootstrap-admin] audit log failed: ${auditError.message}`);
  }

  const { data: roles } = await sb
    .from("user_roles")
    .select("role")
    .eq("user_id", user.id);

  console.log(`[bootstrap-admin] rol "${role}" concedido a ${email}`);
  console.log(
    `[bootstrap-admin] roles actuales: ${(roles ?? []).map((r) => r.role).join(", ")}`
  );
  if (generatedPassword) {
    console.log(
      `[bootstrap-admin] contraseña temporal (solo esta vez; cámbiala tras el primer login): ${generatedPassword}`
    );
  }
}

main().catch((error) => {
  console.error("[bootstrap-admin] falló:", error.message ?? error);
  process.exit(1);
});
