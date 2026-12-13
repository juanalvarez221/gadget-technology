import "server-only";
import { dbQueryOne, dbExecute } from "@/lib/db/pool.server";
import { hasDatabaseEnv } from "@/lib/env.server";
import type { CouponUpsertInput } from "@/modules/admin/coupons/couponSchemas";
import { listCoupons } from "@/modules/commerce/CouponService.server";

export { listCoupons };

export async function upsertCoupon(
  input: CouponUpsertInput,
  actorId: string
): Promise<{ ok: true; message: string; code: string } | { ok: false; message: string }> {
  if (!hasDatabaseEnv()) {
    return { ok: false, message: "La base operativa no está configurada." };
  }

  const percentOff = input.kind === "percent_off" ? input.percentOff : null;
  const amountOffCop = input.kind === "amount_off" ? input.amountOffCop : null;
  const maxDiscountCop =
    input.kind === "percent_off" ? input.maxDiscountCop : null;

  try {
    if (input.id) {
      const existing = await dbQueryOne<{ id: string; code: string }>(
        `SELECT id, code FROM public.coupons WHERE id = $1`,
        [input.id]
      );
      if (!existing) return { ok: false, message: "No encontramos ese cupón." };
      if (existing.code !== input.code) {
        return { ok: false, message: "El código no se puede cambiar. Creá uno nuevo." };
      }
      await dbExecute(
        `UPDATE public.coupons
         SET name = $2, kind = $3::public.coupon_kind, percent_off = $4,
             amount_off_cop = $5, max_discount_cop = $6, min_subtotal_cop = $7,
             starts_at = $8, ends_at = $9, max_redemptions = $10,
             max_per_customer = $11, first_order_only = $12, active = $13,
             notes = $14, updated_at = now()
         WHERE id = $1`,
        [
          input.id,
          input.name,
          input.kind,
          percentOff,
          amountOffCop,
          maxDiscountCop,
          input.minSubtotalCop,
          input.startsAt,
          input.endsAt,
          input.maxRedemptions,
          input.maxPerCustomer,
          input.firstOrderOnly,
          input.active,
          input.notes,
        ]
      );
      return { ok: true, message: "Cupón actualizado.", code: existing.code };
    }

    const clash = await dbQueryOne<{ id: string }>(
      `SELECT id FROM public.coupons WHERE code = $1`,
      [input.code]
    );
    if (clash) {
      return { ok: false, message: "Ya existe un cupón con ese código." };
    }

    const inserted = await dbQueryOne<{ code: string }>(
      `INSERT INTO public.coupons (
         code, name, kind, percent_off, amount_off_cop, max_discount_cop,
         min_subtotal_cop, starts_at, ends_at, max_redemptions, max_per_customer,
         first_order_only, active, notes, created_by
       ) VALUES (
         $1, $2, $3::public.coupon_kind, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15
       )
       RETURNING code`,
      [
        input.code,
        input.name,
        input.kind,
        percentOff,
        amountOffCop,
        maxDiscountCop,
        input.minSubtotalCop,
        input.startsAt,
        input.endsAt,
        input.maxRedemptions,
        input.maxPerCustomer,
        input.firstOrderOnly,
        input.active,
        input.notes,
        actorId,
      ]
    );
    if (!inserted) return { ok: false, message: "No pudimos guardar el cupón." };
    return { ok: true, message: `Cupón ${inserted.code} creado.`, code: inserted.code };
  } catch (error) {
    const message = error instanceof Error ? error.message : "unknown";
    if (message.includes("coupons_code_unique") || message.includes("duplicate")) {
      return { ok: false, message: "Ya existe un cupón con ese código." };
    }
    if (message.includes("coupons_kind_values")) {
      return { ok: false, message: "Revisá el tipo y el valor del descuento." };
    }
    console.error(
      JSON.stringify({
        event: "coupon_upsert_failed",
        message,
      })
    );
    return { ok: false, message: "No pudimos guardar el cupón." };
  }
}

export async function setCouponActive(
  id: string,
  active: boolean
): Promise<
  { ok: true; message: string; code: string } | { ok: false; message: string }
> {
  if (!hasDatabaseEnv()) {
    return { ok: false, message: "La base operativa no está configurada." };
  }
  try {
    const row = await dbQueryOne<{ code: string }>(
      `UPDATE public.coupons SET active = $2, updated_at = now()
       WHERE id = $1
       RETURNING code`,
      [id, active]
    );
    if (!row) return { ok: false, message: "No encontramos ese cupón." };
    return {
      ok: true,
      message: active ? "Cupón activado." : "Cupón pausado.",
      code: row.code,
    };
  } catch (error) {
    console.error(
      JSON.stringify({
        event: "coupon_toggle_failed",
        message: error instanceof Error ? error.message : "unknown",
      })
    );
    return { ok: false, message: "No pudimos actualizar el cupón." };
  }
}

