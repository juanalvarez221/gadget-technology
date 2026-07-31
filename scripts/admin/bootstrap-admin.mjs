#!/usr/bin/env node
/**
 * Concede un rol del panel admin a una cuenta interna.
 *
 * Uso:
 *   node --env-file=.env scripts/admin/bootstrap-admin.mjs --email ops@gadget.co
 *   node --env-file=.env scripts/admin/bootstrap-admin.mjs --email a@b.co --role support
 *   node --env-file=.env scripts/admin/bootstrap-admin.mjs --email a@b.co --password '...' --name 'Ana Ops'
 *
 * Crea el usuario en `auth.users` si no existe (email preconfirmado), sincroniza
 * `public.profiles` y hace upsert en `public.user_roles`. Idempotente.
 * Requiere DATABASE_URL: solo desde un shell de confianza.
 */
import { hash } from "@node-rs/argon2";
import { randomBytes } from "node:crypto";
import pg from "pg";

const VALID_ROLES = ["admin", "catalog_manager", "support", "viewer"];
const MIN_PASSWORD_LENGTH = 12;

/** Argon2id parameters aligned with src/lib/auth/password.server.ts. */
const ARGON2_OPTIONS = {
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
};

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
      "[bootstrap-admin] Missing DATABASE_URL. Run `npm run db:start` then `npm run db:env`."
    );
    process.exit(1);
  }
  return url;
}

function fail(message) {
  console.error(`[bootstrap-admin] ${message}`);
  process.exit(1);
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

  const client = new pg.Client({ connectionString: requiredUrl() });
  await client.connect();

  try {
    const { rows: existingRows } = await client.query(
      `SELECT id, raw_user_meta_data FROM auth.users WHERE email = $1`,
      [email]
    );
    let user = existingRows[0] ?? null;
    let generatedPassword = null;

    if (!user) {
      const password =
        typeof args.password === "string" && args.password.length >= MIN_PASSWORD_LENGTH
          ? args.password
          : (generatedPassword = randomBytes(24).toString("base64url"));

      const passwordHash = await hash(password, ARGON2_OPTIONS);
      const meta = displayName ? { display_name: displayName } : {};

      const { rows: created } = await client.query(
        `INSERT INTO auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data)
         VALUES ($1, $2, now(), $3::jsonb)
         RETURNING id, raw_user_meta_data`,
        [email, passwordHash, JSON.stringify(meta)]
      );
      user = created[0];
      console.log(`[bootstrap-admin] created auth user ${email}`);
    } else {
      console.log(`[bootstrap-admin] found existing auth user ${email}`);
      if (typeof args.password === "string" && args.password.length >= MIN_PASSWORD_LENGTH) {
        const passwordHash = await hash(args.password, ARGON2_OPTIONS);
        await client.query(
          `UPDATE auth.users SET encrypted_password = $2, updated_at = now() WHERE id = $1`,
          [user.id, passwordHash]
        );
        console.log("[bootstrap-admin] password updated");
      } else if (typeof args.password === "string") {
        fail(`--password must be at least ${MIN_PASSWORD_LENGTH} characters`);
      }
    }

    const finalDisplayName = displayName ?? user.raw_user_meta_data?.display_name ?? null;

    await client.query(
      `INSERT INTO public.profiles (id, email, display_name)
       VALUES ($1, $2, $3)
       ON CONFLICT (id) DO UPDATE
       SET email = EXCLUDED.email, display_name = EXCLUDED.display_name, updated_at = now()`,
      [user.id, email, finalDisplayName]
    );

    await client.query(
      `INSERT INTO public.user_roles (user_id, role)
       VALUES ($1, $2)
       ON CONFLICT (user_id, role) DO NOTHING`,
      [user.id, role]
    );

    try {
      await client.query(
        `INSERT INTO public.audit_logs (actor_id, action, table_name, row_id, after_data)
         VALUES (NULL, 'role.grant', 'user_roles', $1, $2::jsonb)`,
        [user.id, JSON.stringify({ role, source: "scripts/admin/bootstrap-admin.mjs" })]
      );
    } catch (error) {
      console.warn(`[bootstrap-admin] audit log failed: ${error.message}`);
    }

    const { rows: roles } = await client.query(
      `SELECT role FROM public.user_roles WHERE user_id = $1`,
      [user.id]
    );

    console.log(`[bootstrap-admin] rol "${role}" concedido a ${email}`);
    console.log(
      `[bootstrap-admin] roles actuales: ${roles.map((r) => r.role).join(", ")}`
    );
    if (generatedPassword) {
      console.log(
        `[bootstrap-admin] contraseña temporal (solo esta vez; cámbiala tras el primer login): ${generatedPassword}`
      );
    }
  } finally {
    await client.end();
  }
}

main().catch((error) => {
  console.error("[bootstrap-admin] falló:", error.message ?? error);
  process.exit(1);
});
