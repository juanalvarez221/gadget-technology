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
 * `--ban` además marca `banned_until = infinity` y revoca las sesiones activas.
 * `--unban` lo revierte. No borra la cuenta ni su historial.
 */
import pg from "pg";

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

function requiredUrl() {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error(
      "[revoke-access] Missing DATABASE_URL. Run `npm run db:start` then `npm run db:env`."
    );
    process.exit(1);
  }
  return url;
}

function fail(message) {
  console.error(`[revoke-access] ${message}`);
  process.exit(1);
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

  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();

  try {
    const { rows: userRows } = await client.query(
      `SELECT id FROM auth.users WHERE email = $1`,
      [email]
    );
    const user = userRows[0];
    if (!user) fail(`No auth user found for ${email}`);

    const { rows: before } = await client.query(
      `SELECT role FROM public.user_roles WHERE user_id = $1`,
      [user.id]
    );
    const existing = before.map((row) => row.role);

    if (existing.length === 0) {
      console.log(`[revoke-access] ${email} had no roles assigned`);
    } else if (role) {
      await client.query(
        `DELETE FROM public.user_roles WHERE user_id = $1 AND role = $2`,
        [user.id, role]
      );
      console.log(`[revoke-access] removed role "${role}" from ${email}`);
    } else {
      await client.query(`DELETE FROM public.user_roles WHERE user_id = $1`, [user.id]);
      console.log(`[revoke-access] removed all roles from ${email}`);
    }

    if (args.ban || args.unban) {
      if (args.unban) {
        await client.query(
          `UPDATE auth.users SET banned_until = NULL, updated_at = now() WHERE id = $1`,
          [user.id]
        );
        console.log(`[revoke-access] lifted ban for ${email}`);
      } else {
        await client.query(
          `UPDATE auth.users SET banned_until = 'infinity'::timestamptz, updated_at = now() WHERE id = $1`,
          [user.id]
        );
        await client.query(
          `UPDATE public.sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL`,
          [user.id]
        );
        console.log(
          `[revoke-access] banned ${email} and revoked active sessions; refresh tokens will stop working`
        );
      }
    }

    try {
      await client.query(
        `INSERT INTO public.audit_logs (actor_id, action, table_name, row_id, before_data, after_data)
         VALUES (NULL, $1, 'user_roles', $2, $3::jsonb, $4::jsonb)`,
        [
          args.unban ? "role.unban" : "role.revoke",
          user.id,
          JSON.stringify({ roles: existing }),
          JSON.stringify({
            revoked: role ?? "all",
            banned: Boolean(args.ban) && !args.unban,
            source: "scripts/admin/revoke-access.mjs",
          }),
        ]
      );
    } catch (error) {
      console.warn(`[revoke-access] audit log failed: ${error.message}`);
    }

    const { rows: after } = await client.query(
      `SELECT role FROM public.user_roles WHERE user_id = $1`,
      [user.id]
    );
    const remaining = after.map((row) => row.role);
    console.log(
      `[revoke-access] remaining roles: ${remaining.length ? remaining.join(", ") : "none"}`
    );
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("[revoke-access] failed:", error.message ?? error);
  process.exit(1);
});
