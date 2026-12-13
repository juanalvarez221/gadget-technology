"use server";

import { revalidatePath } from "next/cache";
import { checkPermission } from "@/lib/auth/authorize.server";
import { couponHref } from "@/lib/coupons/couponQuote";
import {
  setCouponActive,
  upsertCoupon,
} from "@/modules/admin/coupons/CouponAdmin.server";
import type { CouponActionState } from "@/modules/admin/coupons/couponActionState";
import {
  couponToggleSchema,
  couponUpsertSchema,
} from "@/modules/admin/coupons/couponSchemas";

function denial(reason: "unauthenticated" | "forbidden" | "auth_unavailable"): string {
  if (reason === "unauthenticated") return "Tenés que iniciar sesión.";
  if (reason === "auth_unavailable") return "La base operativa no está configurada.";
  return "No tenés permiso para gestionar cupones.";
}

function formString(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "");
}

function formFlag(formData: FormData, key: string): boolean {
  return formData.getAll(key).some((value) => value === "true" || value === "on" || value === "1");
}

export async function upsertCouponAction(
  _previous: CouponActionState,
  formData: FormData
): Promise<CouponActionState> {
  const auth = await checkPermission("coupons:write");
  if (!auth.ok) {
    return { status: "error", message: denial(auth.reason) };
  }

  const id = formString(formData, "id").trim();
  const parsed = couponUpsertSchema.safeParse({
    ...(id ? { id } : {}),
    code: formString(formData, "code"),
    name: formString(formData, "name"),
    kind: formString(formData, "kind"),
    percentOff: formString(formData, "percentOff"),
    amountOffCop: formString(formData, "amountOffCop"),
    maxDiscountCop: formString(formData, "maxDiscountCop"),
    minSubtotalCop: formString(formData, "minSubtotalCop"),
    startsAt: formString(formData, "startsAt"),
    endsAt: formString(formData, "endsAt"),
    maxRedemptions: formString(formData, "maxRedemptions"),
    maxPerCustomer: formString(formData, "maxPerCustomer"),
    firstOrderOnly: formFlag(formData, "firstOrderOnly"),
    active: formFlag(formData, "active"),
    notes: formString(formData, "notes"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: parsed.error.issues[0]?.message ?? "Revisá los datos del cupón.",
    };
  }

  const result = await upsertCoupon(parsed.data, auth.actor.id);
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/dashboard/coupons");
  revalidatePath(couponHref(result.code));
  return { status: "success", message: result.message, code: result.code };
}

export async function toggleCouponAction(
  _previous: CouponActionState,
  formData: FormData
): Promise<CouponActionState> {
  const auth = await checkPermission("coupons:write");
  if (!auth.ok) {
    return { status: "error", message: denial(auth.reason) };
  }

  const parsed = couponToggleSchema.safeParse({
    id: formString(formData, "id"),
    active: formString(formData, "active"),
  });
  if (!parsed.success) {
    return { status: "error", message: "Cupón inválido." };
  }

  const result = await setCouponActive(parsed.data.id, parsed.data.active);
  if (!result.ok) return { status: "error", message: result.message };
  revalidatePath("/dashboard/coupons");
  if (result.code) revalidatePath(couponHref(result.code));
  return { status: "success", message: result.message, code: result.code };
}
