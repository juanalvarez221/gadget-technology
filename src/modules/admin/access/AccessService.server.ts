import "server-only";
import { hashPassword } from "@/lib/auth/password.server";
import { dbQuery, dbQueryOne, withTransaction } from "@/lib/db/pool.server";
import type { AppRole } from "@/lib/auth/permissions";
import type { GrantAccessInput, RevokeAccessInput } from "@/modules/admin/access/accessSchemas";

export type AccessWriteResult =
  | { ok: true; message: string }
  | { ok: false; message: string };

async function countAdmins(): Promise<number> {
  const row = await dbQueryOne<{ n: string }>(
    `SELECT COUNT(*)::text AS n FROM public.user_roles WHERE role = 'admin'`
  );
  return Number(row?.n ?? 0);
}

export async function grantAccess(
  input: GrantAccessInput,
  actorId: string
): Promise<AccessWriteResult> {
  const email = input.email;
  const displayName = input.displayName?.trim() || null;
  const passwordHash = await hashPassword(input.password);

  try {
    await withTransaction(async (query) => {
      const existing = await query<{ id: string }>(
        `SELECT id FROM auth.users WHERE email = $1`,
        [email]
      );
      let userId = existing[0]?.id;

      if (!userId) {
        const created = await query<{ id: string }>(
          `INSERT INTO auth.users (email, encrypted_password, email_confirmed_at, raw_user_meta_data)
           VALUES ($1, $2, now(), $3::jsonb)
           RETURNING id`,
          [
            email,
            passwordHash,
            JSON.stringify(displayName ? { display_name: displayName } : {}),
          ]
        );
        userId = created[0]!.id;
      } else {
        await query(
          `UPDATE auth.users SET encrypted_password = $2, updated_at = now() WHERE id = $1`,
          [userId, passwordHash]
        );
      }

      await query(
        `INSERT INTO public.profiles (id, email, display_name)
         VALUES ($1, $2, $3)
         ON CONFLICT (id) DO UPDATE
         SET email = EXCLUDED.email,
             display_name = COALESCE(EXCLUDED.display_name, public.profiles.display_name),
             updated_at = now()`,
        [userId, email, displayName]
      );

      await query(
        `INSERT INTO public.user_roles (user_id, role)
         VALUES ($1, $2)
         ON CONFLICT (user_id, role) DO NOTHING`,
        [userId, input.role]
      );

      await query(
        `INSERT INTO public.audit_logs (actor_id, action, table_name, row_id, after_data)
         VALUES ($1, 'role.grant', 'user_roles', $2, $3::jsonb)`,
        [actorId, userId, JSON.stringify({ role: input.role, email, source: "dashboard" })]
      );
    });
  } catch {
    return { ok: false, message: "No se pudo conceder el acceso." };
  }

  return {
    ok: true,
    message: `Acceso «${input.role}» concedido a ${email}.`,
  };
}

export async function revokeAccess(
  input: RevokeAccessInput,
  actorId: string
): Promise<AccessWriteResult> {
  if (input.userId === actorId && input.role === "admin") {
    return { ok: false, message: "No podés quitarte el rol de administrador." };
  }

  const target = await dbQueryOne<{ email: string | null }>(
    `SELECT email FROM auth.users WHERE id = $1`,
    [input.userId]
  );
  if (!target) {
    return { ok: false, message: "No encontramos esa cuenta." };
  }

  if (input.role === "admin") {
    const admins = await countAdmins();
    const isAdmin = await dbQueryOne<{ user_id: string }>(
      `SELECT user_id FROM public.user_roles WHERE user_id = $1 AND role = 'admin' LIMIT 1`,
      [input.userId]
    );
    if (isAdmin && admins <= 1) {
      return { ok: false, message: "Tiene que quedar al menos un administrador." };
    }
  }

  const deleted = await dbQuery<{ role: AppRole }>(
    `DELETE FROM public.user_roles WHERE user_id = $1 AND role = $2 RETURNING role`,
    [input.userId, input.role]
  );
  if (deleted.length === 0) {
    return { ok: false, message: "Esa cuenta no tenía ese rol." };
  }

  try {
    await dbQuery(
      `INSERT INTO public.audit_logs (actor_id, action, table_name, row_id, after_data)
       VALUES ($1, 'role.revoke', 'user_roles', $2, $3::jsonb)`,
      [
        actorId,
        input.userId,
        JSON.stringify({ role: input.role, source: "dashboard" }),
      ]
    );
  } catch {
    // Audit is best-effort; the revoke already landed.
  }

  return {
    ok: true,
    message: `Rol «${input.role}» quitado${target.email ? ` de ${target.email}` : ""}.`,
  };
}
