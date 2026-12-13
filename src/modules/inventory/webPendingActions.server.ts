"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { checkPermission } from "@/lib/auth/authorize.server";
import { matchWebPendingManual } from "@/modules/inventory/WebPending.server";
import type { WebPendingActionState } from "@/modules/inventory/webPendingActionState";

const MatchSchema = z.object({
  pendingId: z.string().uuid(),
});

export async function matchWebPendingAction(
  _previous: WebPendingActionState,
  formData: FormData
): Promise<WebPendingActionState> {
  const auth = await checkPermission("inventory:write");
  if (!auth.ok) {
    return {
      status: "error",
      message:
        auth.reason === "unauthenticated"
          ? "Tenés que iniciar sesión."
          : "No tenés permiso para inventario.",
    };
  }

  const parsed = MatchSchema.safeParse({
    pendingId: String(formData.get("pendingId") ?? ""),
  });
  if (!parsed.success) {
    return { status: "error", message: "Pendiente inválido." };
  }

  const result = await matchWebPendingManual({
    pendingId: parsed.data.pendingId,
    actorId: auth.actor.id,
  });
  if (!result.ok) {
    return { status: "error", message: result.message };
  }

  revalidatePath("/dashboard/inventory");
  revalidatePath("/dashboard");
  return {
    status: "success",
    message: "Marcado como registrado en Eleventa.",
  };
}
