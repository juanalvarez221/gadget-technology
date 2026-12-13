"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { TicketPercent } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  OpsActionButton,
  OpsEmpty,
  OpsMetricCard,
  OpsPageHeader,
  OpsPanel,
  OpsTanStackTable,
  type OpsTanStackColumnDef,
} from "@/components/dashboard/ops";
import {
  COUPON_KIND_LABELS,
  COUPON_STATUS_LABELS,
  couponHref,
  couponStatus,
  couponWindowLabel,
  describeCouponRule,
  type CouponRow,
  type CouponStatus,
} from "@/lib/coupons/couponQuote";
import { formatMoney } from "@/lib/formatMoney";
import { replaceListUrl, setParamIf } from "@/lib/ops/listState";
import type { CouponsFilter } from "@/lib/ops/couponsListState";

const COUPONS_PATH = "/dashboard/coupons";

function persistFilter(filter: CouponsFilter) {
  const params = new URLSearchParams();
  setParamIf(params, "estado", filter, "all");
  replaceListUrl(COUPONS_PATH, params.toString());
}

function matchesFilter(row: CouponRow, filter: CouponsFilter): boolean {
  if (filter === "all") return true;
  if (filter === "free_shipping") return row.kind === "free_shipping";
  return couponStatus(row) === filter;
}

function statusBadgeVariant(
  status: CouponStatus
): "success" | "warning" | "secondary" {
  if (status === "activo") return "success";
  if (status === "programado") return "warning";
  return "secondary";
}

export function CouponsWorkspace({
  rows,
  canWrite,
  totalDiscountCop,
  totalRedemptions,
  freeShippingRedemptions,
  initialFilter = "all",
}: {
  rows: readonly CouponRow[];
  canWrite: boolean;
  totalDiscountCop: number;
  totalRedemptions: number;
  freeShippingRedemptions: number;
  initialFilter?: CouponsFilter;
}) {
  const router = useRouter();
  const [filter, setFilter] = useState<CouponsFilter>(initialFilter);

  useEffect(() => {
    persistFilter(filter);
  }, [filter]);

  const counts = useMemo(() => {
    const next = {
      all: rows.length,
      activo: 0,
      programado: 0,
      pausado: 0,
      vencido: 0,
      free_shipping: 0,
    };
    for (const row of rows) {
      next[couponStatus(row)] += 1;
      if (row.kind === "free_shipping") next.free_shipping += 1;
    }
    return next;
  }, [rows]);

  const visible = useMemo(
    () => rows.filter((row) => matchesFilter(row, filter)),
    [rows, filter]
  );

  const columns = useMemo<OpsTanStackColumnDef<CouponRow>[]>(
    () => [
      {
        accessorKey: "code",
        header: "Código",
        cell: ({ row }) => (
          <span className="ops-mono font-medium">{row.original.code}</span>
        ),
      },
      {
        accessorKey: "name",
        header: "Nombre",
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{row.original.name}</p>
            <p className="text-[11px] text-[var(--ops-text-tertiary)]">
              {describeCouponRule(row.original)}
            </p>
          </div>
        ),
      },
      {
        id: "window",
        header: "Vigencia",
        cell: ({ row }) => (
          <span className="text-xs">{couponWindowLabel(row.original)}</span>
        ),
      },
      {
        id: "uses",
        header: "Usos",
        cell: ({ row }) => {
          const cap = row.original.maxRedemptions;
          return (
            <span className="ops-mono text-xs">
              {row.original.redeemedCount}
              {cap != null ? ` / ${cap}` : ""}
            </span>
          );
        },
      },
      {
        id: "min",
        header: "Mínimo",
        cell: ({ row }) =>
          row.original.minSubtotalCop > 0
            ? formatMoney(row.original.minSubtotalCop)
            : "·",
      },
      {
        id: "status",
        header: "Estado",
        cell: ({ row }) => {
          const status = couponStatus(row.original);
          return (
            <Badge variant={statusBadgeVariant(status)}>
              {COUPON_STATUS_LABELS[status]}
            </Badge>
          );
        },
      },
      {
        accessorKey: "kind",
        header: "Tipo",
        cell: ({ row }) => (
          <span className="text-xs">{COUPON_KIND_LABELS[row.original.kind]}</span>
        ),
      },
    ],
    []
  );

  return (
    <div>
      <OpsPageHeader
        title="Cupones"
        description={
          canWrite
            ? "Alta, vigencia y usos. El cliente escribe el código en el checkout."
            : "Solo lectura. Cómo están armados los cupones de la tienda."
        }
        actions={
          canWrite ? (
            <OpsActionButton variant="primary" href="/dashboard/coupons/nuevo">
              <TicketPercent className="size-3.5" aria-hidden />
              Nuevo cupón
            </OpsActionButton>
          ) : undefined
        }
      />

      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <OpsMetricCard
          label="Cupones"
          value={counts.all}
          hint="Todos los códigos cargados."
          active={filter === "all"}
          onClick={() => setFilter("all")}
        />
        <OpsMetricCard
          label="Activos"
          value={counts.activo}
          hint="Vigentes y disponibles en checkout."
          active={filter === "activo"}
          onClick={() => setFilter("activo")}
        />
        <OpsMetricCard
          label="Usos"
          value={totalRedemptions}
          hint="Canjes registrados en pedidos."
        />
        <OpsMetricCard
          label="Descuento dado"
          value={formatMoney(totalDiscountCop)}
          hint="Suma de descuentos en productos. El envío gratis no entra acá."
        />
      </div>
      <div className="mb-4 grid grid-cols-2 gap-3 lg:grid-cols-3">
        <OpsMetricCard
          label="Programados"
          value={counts.programado}
          active={filter === "programado"}
          onClick={() => setFilter("programado")}
        />
        <OpsMetricCard
          label="Pausados / vencidos"
          value={counts.pausado + counts.vencido}
          active={filter === "pausado" || filter === "vencido"}
          onClick={() => setFilter(counts.pausado > 0 ? "pausado" : "vencido")}
        />
        <OpsMetricCard
          label="Envío gratis"
          value={freeShippingRedemptions}
          hint={`${counts.free_shipping} códigos de envío gratis.`}
          active={filter === "free_shipping"}
          onClick={() => setFilter("free_shipping")}
        />
      </div>

      <OpsPanel
        title="Listado"
        description={`${visible.length} ${visible.length === 1 ? "cupón" : "cupones"}`}
      >
        {rows.length === 0 ? (
          <OpsEmpty
            title="Todavía no hay cupones"
            description="Creá uno con descuento en productos o envío gratis. El cliente lo escribe en el checkout."
            action={
              canWrite
                ? { label: "Nuevo cupón", href: "/dashboard/coupons/nuevo" }
                : undefined
            }
          />
        ) : (
          <OpsTanStackTable
            columns={columns}
            data={[...visible]}
            getRowId={(row) => row.id}
            searchable
            searchPlaceholder="Buscar código o nombre…"
            emptyState={{
              title: "Nada en este filtro",
              description: "Probá otro estado o buscá por código.",
            }}
            onRowClick={(row) => router.push(couponHref(row.code))}
          />
        )}
      </OpsPanel>
    </div>
  );
}
