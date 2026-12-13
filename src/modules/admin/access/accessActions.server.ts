"use server";

import { revalidatePath } from "next/cache";
import { checkPermission } from "@/lib/auth/authorize.server";
import {
  grantAccess,
  revokeAccess,
} from "@/modules/admin/access/AccessService.server";
import type { AccessActionState } from "@/modules/admin/access/accessActionState";
import {
  grantAccessSchema,
  revokeAccessSchema,
} from "@/modules/admin/access/accessSchemas";

function denial(reason: "unauthenticated" | "forbidden" | "auth_unavailable"): string {
  if (reason === "unauthenticated") return "Tenés que iniciar sesión.";
  if (reason === "auth_unavailable") return "La base operativa no está configurada.";
  return "No tenés permiso para gestionar accesos.";
}

export async function grantAccessAction(
  _previous: AccessActionState,
  formData: FormData
): Promise<AccessActionState> {
  const auth = await checkPermission("access:write");
  if (!auth.ok) {
    return { status: "error", message: denial(auth.reason) };
  }

  const parsed = grantAccessSchema.safeParse({
    email: String(formData.get("email") ?? ""),
    password: String(formData.get("password") ?? ""),
    displayName: String(formData.get("displayName") ?? ""),
    role: String(formData.get("role") ?? ""),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá email, contraseña (mín. 12) y rol.",
    };
  }

  const result = await grantAccess(parsed.data, auth.actor.id);
  if (!result.ok) return { status: "error", message: result.message };

  revalidatePath("/dashboard/access");
  return { status: "success", message: result.message };
}

export async function revokeAccessAction(
  _previous: AccessActionState,
  formData: FormData
): Promise<AccessActionState> {
  const auth = await checkPermission("access:write");
  if (!auth.ok) {
    return { status: "error", message: denial(auth.reason) };
  }

  const parsed = revokeAccessSchema.safeParse({
    userId: String(formData.get("userId") ?? ""),
    role: String(formData.get("role") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", message: "Rol o cuenta inválidos." };
  }

  const result = await revokeAccess(parsed.data, auth.actor.id);
  if (!result.ok) return { status: "error", message: result.message };

  revalidatePath("/dashboard/access");
  return { status: "success", message: result.message };
}
