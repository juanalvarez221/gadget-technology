import { z } from "zod";
import {
  COUPON_CODE_PATTERN,
  COUPON_KINDS,
  RESERVED_COUPON_CODES,
  normalizeCouponCode,
} from "@/lib/coupons/couponQuote";

function optionalInt(min: number) {
  return z.preprocess((value) => {
    if (value === "" || value == null) return null;
    if (typeof value === "string") {
      const digits = value.replace(/\D/g, "");
      if (!digits) return null;
      return Number(digits);
    }
    return value;
  }, z.number().int().min(min).nullable());
}

function optionalIso(value: unknown): string | null {
  if (value == null) return null;
  const raw = String(value).trim();
  if (!raw) return null;
  const parsed = Date.parse(raw);
  if (!Number.isFinite(parsed)) return null;
  return new Date(parsed).toISOString();
}

export const couponUpsertSchema = z
  .object({
    id: z.string().uuid().optional(),
    code: z
      .string()
      .transform(normalizeCouponCode)
      .pipe(
        z
          .string()
          .regex(COUPON_CODE_PATTERN, "Código: 3 a 24 caracteres, letras, números o guion.")
      ),
    name: z.string().trim().min(2, "Nombre demasiado corto.").max(80),
    kind: z.enum(COUPON_KINDS),
    percentOff: optionalInt(1),
    amountOffCop: optionalInt(1),
    maxDiscountCop: optionalInt(1),
    minSubtotalCop: optionalInt(0).transform((v) => v ?? 0),
    startsAt: z.preprocess(optionalIso, z.string().datetime({ offset: true }).nullable()),
    endsAt: z.preprocess(optionalIso, z.string().datetime({ offset: true }).nullable()),
    maxRedemptions: optionalInt(1),
    maxPerCustomer: optionalInt(1),
    firstOrderOnly: z.boolean(),
    active: z.boolean(),
    notes: z
      .string()
      .trim()
      .max(400)
      .optional()
      .transform((v) => (v ? v : null)),
  })
  .superRefine((value, ctx) => {
    if (RESERVED_COUPON_CODES.has(value.code)) {
      ctx.addIssue({
        code: "custom",
        path: ["code"],
        message: "Ese código está reservado. Elegí otro.",
      });
    }
    if (value.kind === "percent_off") {
      if (value.percentOff == null || value.percentOff < 1 || value.percentOff > 100) {
        ctx.addIssue({
          code: "custom",
          path: ["percentOff"],
          message: "Indicá un porcentaje entre 1 y 100.",
        });
      }
    }
    if (value.kind === "amount_off") {
      if (value.amountOffCop == null || value.amountOffCop < 1) {
        ctx.addIssue({
          code: "custom",
          path: ["amountOffCop"],
          message: "Indicá el descuento en pesos (solo productos).",
        });
      }
    }
    if (
      value.startsAt &&
      value.endsAt &&
      Date.parse(value.startsAt) >= Date.parse(value.endsAt)
    ) {
      ctx.addIssue({
        code: "custom",
        path: ["endsAt"],
        message: "La fecha de cierre tiene que ser posterior al inicio.",
      });
    }
  });

export const couponToggleSchema = z.object({
  id: z.string().uuid(),
  active: z.preprocess(
    (v) => v === true || v === "true" || v === "on" || v === "1",
    z.boolean()
  ),
});

export type CouponUpsertInput = z.infer<typeof couponUpsertSchema>;
