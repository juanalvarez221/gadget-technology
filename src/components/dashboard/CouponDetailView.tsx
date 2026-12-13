"use client";

import { useActionState, useEffect, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { CouponEditorForm } from "@/components/dashboard/CouponEditorForm";
import {
  OpsActionButton,
  OpsEmpty,
  OpsPanel,
  OpsTanStackTable,
  type OpsTanStackColumnDef,
} from "@/components/dashboard/ops";
import {
  COUPON_KIND_LABELS,
  COUPON_STATUS_LABELS,
  couponStatus,
  couponWindowLabel,
  describeCouponRule,
  type CouponRow,
} from "@/lib/coupons/couponQuote";
import { formatMoney } from "@/lib/formatMoney";
import { toggleCouponAction } from "@/modules/admin/coupons/couponActions.server";
import { INITIAL_COUPON_ACTION_STATE } from "@/modules/admin/coupons/couponActionState";
import type { CouponRedemptionRow } from "@/lib/coupons/couponQuote";

function formatUsedAt(value: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

function ToggleCouponButton({ coupon }: { coupon: CouponRow }) {
  const [state, action, pending] = useActionState(
    toggleCouponAction,
    INITIAL_COUPON_ACTION_STATE
  );
  const toasted = useRef<string | null>(null);

  useEffect(() => {
    if (state.status === "idle") return;
    const key = `${state.status}:${state.message ?? ""}`;
    if (toasted.current === key) return;
    toasted.current = key;
    if (state.status === "success") toast.success(state.message);
    else if (state.status === "error" && state.message) toast.error(state.message);
  }, [state]);

  const nextActive = !coupon.active;
  return (
    <form action={action}>
      <input type="hidden" name="id" value={coupon.id} />
      <input type="hidden" name="active" value={nextActive ? "true" : "false"} />
      <OpsActionButton type="submit" variant="ghost" disabled={pending}>
        {pending ? "…" : nextActive ? "Activar" : "Pausar"}
      </OpsActionButton>
    </form>
  );
}

export function CouponDetailView({
  coupon,
  redemptions,
  canWrite,
}: {
  coupon: CouponRow;
  redemptions: readonly CouponRedemptionRow[];
  canWrite: boolean;
}) {
  const router = useRouter();
  const status = couponStatus(coupon);
  const statusVariant =
    status === "activo" ? "success" : status === "programado" ? "warning" : "secondary";

  const columns = useMemo<OpsTanStackColumnDef<CouponRedemptionRow>[]>(
    () => [
      {
        accessorKey: "orderReference",
        header: "Pedido",
        cell: ({ row }) => (
          <span className="ops-mono font-medium">{row.original.orderReference}</span>
        ),
      },
      {
        accessorKey: "createdAt",
        header: "Fecha",
        cell: ({ row }) => (
          <span className="text-xs">{formatUsedAt(row.original.createdAt)}</span>
        ),
      },
      {
        accessorKey: "documentMask",
        header: "Documento",
        cell: ({ row }) => (
          <span className="ops-mono text-xs">{row.original.documentMask}</span>
        ),
      },
      {
        accessorKey: "discountCop",
        header: "Descuento",
        cell: ({ row }) =>
          row.original.discountCop > 0 ? formatMoney(row.original.discountCop) : "·",
      },
      {
        id: "shipping",
        header: "Envío",
        cell: ({ row }) => (row.original.freeShipping ? "Gratis" : "·"),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <OpsPanel
        title={coupon.code}
        description={`${describeCouponRule(coupon)} · ${couponWindowLabel(coupon)}`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={statusVariant}>{COUPON_STATUS_LABELS[status]}</Badge>
            <Badge variant="secondary">{COUPON_KIND_LABELS[coupon.kind]}</Badge>
            {canWrite ? <ToggleCouponButton coupon={coupon} /> : null}
          </div>
        }
      >
        <dl className="grid gap-3 sm:grid-cols-3">
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ops-text-secondary)]">
              Usos
            </dt>
            <dd className="ops-mono mt-1 text-sm">
              {coupon.redeemedCount}
              {coupon.maxRedemptions != null ? ` / ${coupon.maxRedemptions}` : ""}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ops-text-secondary)]">
              Mínimo
            </dt>
            <dd className="ops-mono mt-1 text-sm">
              {coupon.minSubtotalCop > 0 ? formatMoney(coupon.minSubtotalCop) : "Sin mínimo"}
            </dd>
          </div>
          <div>
            <dt className="text-[10px] font-semibold uppercase tracking-[0.06em] text-[var(--ops-text-secondary)]">
              Por cliente
            </dt>
            <dd className="ops-mono mt-1 text-sm">
              {coupon.firstOrderOnly
                ? "Solo primera compra"
                : coupon.maxPerCustomer != null
                  ? coupon.maxPerCustomer
                  : "Sin tope"}
            </dd>
          </div>
        </dl>
      </OpsPanel>

      {canWrite ? <CouponEditorForm initial={coupon} /> : null}

      <OpsPanel
        title="Usos"
        description={`${redemptions.length} ${redemptions.length === 1 ? "canje" : "canjes"} recientes`}
      >
        {redemptions.length === 0 ? (
          <OpsEmpty
            title="Todavía no se usó"
            description="Cuando un cliente lo aplique en el checkout, el pedido aparece acá."
          />
        ) : (
          <OpsTanStackTable
            columns={columns}
            data={[...redemptions]}
            getRowId={(row) => row.id}
            onRowClick={(row) => {
              router.push(
                `/dashboard/orders?q=${encodeURIComponent(row.orderReference)}`
              );
            }}
          />
        )}
      </OpsPanel>
    </div>
  );
}
