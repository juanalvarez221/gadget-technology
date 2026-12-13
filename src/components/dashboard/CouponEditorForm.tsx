"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { persistSaveAck } from "@/components/dashboard/OpsSaveAck";
import { OpsActionButton, OpsPanel } from "@/components/dashboard/ops";
import {
  COUPON_KIND_LABELS,
  couponHref,
  type CouponKind,
  type CouponRow,
} from "@/lib/coupons/couponQuote";
import { upsertCouponAction } from "@/modules/admin/coupons/couponActions.server";
import { INITIAL_COUPON_ACTION_STATE } from "@/modules/admin/coupons/couponActionState";

const fieldClass =
  "h-10 border-[var(--ops-border)] bg-[var(--gt-bg)] text-[var(--ops-text-primary)]";

const selectClass =
  "flex h-10 w-full rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-3 py-2 text-sm text-[var(--ops-text-primary)] outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)] disabled:opacity-50";

function toDatetimeLocalValue(iso: string | null): string {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const shifted = date.getTime() - date.getTimezoneOffset() * 60_000;
  return new Date(shifted).toISOString().slice(0, 16);
}

export function CouponEditorForm({
  initial,
}: {
  initial?: CouponRow | null;
}) {
  const router = useRouter();
  const isEdit = Boolean(initial);
  const [kind, setKind] = useState<CouponKind>(initial?.kind ?? "percent_off");
  const [state, action, pending] = useActionState(
    upsertCouponAction,
    INITIAL_COUPON_ACTION_STATE
  );
  const toasted = useRef<string | null>(null);

  useEffect(() => {
    if (state.status === "idle") return;
    const key = `${state.status}:${state.message ?? ""}:${state.code ?? ""}`;
    if (toasted.current === key) return;
    toasted.current = key;
    if (state.status === "success") {
      persistSaveAck({
        title: isEdit ? "Cupón actualizado" : "Cupón creado",
        message: state.message ?? (isEdit ? "Los cambios quedaron guardados." : "El cupón ya se puede usar en el checkout."),
      });
      toast.success(state.message ?? (isEdit ? "Cupón actualizado." : "Cupón creado."));
      if (!isEdit && state.code) {
        router.push(couponHref(state.code));
      } else {
        router.refresh();
      }
    } else if (state.status === "error" && state.message) {
      toast.error(state.message);
    }
  }, [state, isEdit, router]);

  return (
    <form action={action} className="space-y-4">
      {initial ? <input type="hidden" name="id" value={initial.id} /> : null}

      <OpsPanel
        title="Beneficio"
        description="El % y los pesos aplican solo a productos. El envío no se descuenta, salvo envío gratis."
      >
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Código</span>
            <Input
              name="code"
              required
              maxLength={24}
              defaultValue={initial?.code ?? ""}
              disabled={pending || isEdit}
              className={`${fieldClass} uppercase`}
              placeholder="VERANO10"
            />
            <span className="text-[11px] text-[var(--ops-text-tertiary)]">
              Lo escribe el cliente en el checkout. Letras, números o guion.
            </span>
          </label>

          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Nombre interno</span>
            <Input
              name="name"
              required
              maxLength={80}
              defaultValue={initial?.name ?? ""}
              disabled={pending}
              className={fieldClass}
              placeholder="Descuento de lanzamiento"
            />
          </label>

          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            <span className="font-medium">Tipo</span>
            <select
              name="kind"
              required
              disabled={pending}
              value={kind}
              onChange={(e) => setKind(e.target.value as CouponKind)}
              className={selectClass}
            >
              {(Object.keys(COUPON_KIND_LABELS) as CouponKind[]).map((value) => (
                <option key={value} value={value}>
                  {COUPON_KIND_LABELS[value]}
                </option>
              ))}
            </select>
          </label>

          {kind === "percent_off" ? (
            <>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Porcentaje</span>
                <Input
                  name="percentOff"
                  type="number"
                  min={1}
                  max={100}
                  required
                  defaultValue={initial?.percentOff ?? 10}
                  disabled={pending}
                  className={fieldClass}
                />
              </label>
              <label className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Tope COP</span>
                <Input
                  name="maxDiscountCop"
                  inputMode="numeric"
                  defaultValue={initial?.maxDiscountCop ?? ""}
                  disabled={pending}
                  className={fieldClass}
                  placeholder="Opcional"
                />
              </label>
            </>
          ) : null}

          {kind === "amount_off" ? (
            <label className="flex flex-col gap-1 text-sm md:col-span-2">
              <span className="font-medium">Descuento COP (productos)</span>
              <Input
                name="amountOffCop"
                inputMode="numeric"
                required
                defaultValue={initial?.amountOffCop ?? ""}
                disabled={pending}
                className={fieldClass}
                placeholder="20000"
              />
            </label>
          ) : null}

          {kind === "free_shipping" ? (
            <p className="rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-3 py-2 text-xs leading-relaxed text-[var(--ops-text-secondary)] md:col-span-2">
              El total de productos no cambia. En el pedido queda marcado envío gratis
              para que el equipo no cobre flete.
            </p>
          ) : null}

          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            <span className="font-medium">Mínimo de compra COP</span>
            <Input
              name="minSubtotalCop"
              inputMode="numeric"
              defaultValue={initial?.minSubtotalCop || ""}
              disabled={pending}
              className={fieldClass}
              placeholder="0"
            />
          </label>
        </div>
      </OpsPanel>

      <OpsPanel title="Vigencia y límites">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Desde</span>
            <Input
              name="startsAt"
              type="datetime-local"
              defaultValue={toDatetimeLocalValue(initial?.startsAt ?? null)}
              disabled={pending}
              className={fieldClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Hasta</span>
            <Input
              name="endsAt"
              type="datetime-local"
              defaultValue={toDatetimeLocalValue(initial?.endsAt ?? null)}
              disabled={pending}
              className={fieldClass}
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Usos totales</span>
            <Input
              name="maxRedemptions"
              type="number"
              min={1}
              defaultValue={initial?.maxRedemptions ?? ""}
              disabled={pending}
              className={fieldClass}
              placeholder="Ilimitado"
            />
          </label>
          <label className="flex flex-col gap-1 text-sm">
            <span className="font-medium">Por cliente</span>
            <Input
              name="maxPerCustomer"
              type="number"
              min={1}
              defaultValue={initial?.maxPerCustomer ?? 1}
              disabled={pending}
              className={fieldClass}
            />
          </label>
          <label className="flex items-center gap-2 text-sm md:col-span-2">
            <input
              type="checkbox"
              name="firstOrderOnly"
              value="true"
              defaultChecked={initial?.firstOrderOnly ?? false}
              disabled={pending}
            />
            Solo primera compra (por cédula)
          </label>
          <label className="flex items-center gap-2 text-sm md:col-span-2">
            <input
              type="checkbox"
              name="active"
              value="true"
              defaultChecked={initial?.active ?? true}
              disabled={pending}
            />
            Activo
          </label>
          <label className="flex flex-col gap-1 text-sm md:col-span-2">
            <span className="font-medium">Notas</span>
            <textarea
              name="notes"
              maxLength={400}
              defaultValue={initial?.notes ?? ""}
              disabled={pending}
              className="min-h-20 w-full rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-3 py-2 text-sm text-[var(--ops-text-primary)]"
            />
          </label>
        </div>
      </OpsPanel>

      {state.status === "error" && state.message ? (
        <p className="rounded-[var(--ops-radius-sm)] border border-[var(--ops-danger)]/30 bg-[var(--ops-danger-subtle)] px-3 py-2 text-sm text-[var(--ops-danger)]">
          {state.message}
        </p>
      ) : null}

      <OpsActionButton type="submit" variant="primary" disabled={pending}>
        {pending ? "Guardando…" : isEdit ? "Guardar cambios" : "Crear cupón"}
      </OpsActionButton>
    </form>
  );
}
