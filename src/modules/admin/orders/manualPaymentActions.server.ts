"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requirePermission } from "@/lib/auth/authorize.server";
import {
  rejectManualPaymentProof,
  verifyManualPayment,
} from "@/modules/commerce/PaymentService.server";

const verifySchema = z.object({
  orderId: z.string().uuid(),
  /** Monto que ops ve acreditado en el banco, en pesos enteros. */
  receivedAmountCop: z.coerce.number().int().positive().max(1_000_000_000),
  /** Número de aprobación / comprobante bancario. */
  bankReference: z.string().trim().min(4).max(64),
});

const rejectSchema = z.object({
  orderId: z.string().uuid(),
  reason: z.string().trim().min(5).max(280),
});

export type VerifyManualPaymentActionResult =
  | { ok: true }
  | { ok: false; error: string };

function revalidateOrders() {
  revalidatePath("/dashboard/orders");
  revalidatePath("/dashboard/customers");
  revalidatePath("/dashboard");
}

export async function verifyManualPaymentAction(
  raw: unknown
): Promise<VerifyManualPaymentActionResult> {
  const actor = await requirePermission("orders:write", "/dashboard/orders");
  const parsed = verifySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Completá el monto recibido y el número de la transacción bancaria.",
    };
  }

  const result = await verifyManualPayment({
    orderId: parsed.data.orderId,
    actor: actor.email ?? actor.id,
    receivedAmountCop: parsed.data.receivedAmountCop,
    bankReference: parsed.data.bankReference,
  });
  if (!result.ok) return result;

  revalidateOrders();
  return { ok: true };
}

export async function rejectManualPaymentProofAction(
  raw: unknown
): Promise<VerifyManualPaymentActionResult> {
  const actor = await requirePermission("orders:write", "/dashboard/orders");
  const parsed = rejectSchema.safeParse(raw);
  if (!parsed.success) {
    return { ok: false, error: "Escribí el motivo para el cliente (mínimo 5 caracteres)." };
  }

  const result = await rejectManualPaymentProof({
    orderId: parsed.data.orderId,
    actor: actor.email ?? actor.id,
    reason: parsed.data.reason,
  });
  if (!result.ok) return result;

  revalidateOrders();
  return { ok: true };
}
