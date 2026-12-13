"use client";

import {
  useEffect,
  useMemo,
  useOptimistic,
  useState,
  useTransition,
} from "react";
import {
  Copy,
  MessageCircle,
  Pencil,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import type { SortingState } from "@tanstack/react-table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import {
  OrderDetailView,
  formatOpsDateTime,
} from "@/components/dashboard/OrderDetailView";
import {
  OpsActionButton,
  OpsFormSheet,
  OpsMetricCard,
  OpsPanel,
  OpsTanStackTable,
  type OpsTanStackColumnDef,
} from "@/components/dashboard/ops";
import { formatMoney } from "@/lib/formatMoney";
import type { OrderRow } from "@/lib/dashboard/queries.server";
import {
  advanceOrderStatusAction,
  cancelOrderAction,
  updateOrderDetailsAction,
} from "@/modules/admin/orders/orderStatusActions.server";
import {
  rejectManualPaymentProofAction,
  verifyManualPaymentAction,
} from "@/modules/admin/orders/manualPaymentActions.server";
import {
  getOrderStatusAdminLabel,
  nextFulfillmentStatus,
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";
import { getOrderPresentation } from "@/modules/commerce/orderDisplay";
import {
  DEFAULT_ORDERS_LIST_STATE,
  persistOrdersListState,
  type OrdersDateFilter,
  type OrdersListState,
  type OrdersPaymentFilter,
  type OrdersProofFilter,
} from "@/lib/ops/ordersListState";

interface OrdersWorkspaceProps {
  rows: readonly OrderRow[];
  byStatus: readonly { status: string; count: number }[];
  canWrite: boolean;
  initialListState?: OrdersListState;
}

type OptimisticOrderUpdate =
  | { type: "status"; id: string; status: string }
  | {
      type: "payment";
      id: string;
      providerStatus: string;
    }
  | { type: "details"; id: string; patch: Partial<OrderRow> };

const REJECT_REASONS = [
  "El comprobante no se lee bien",
  "El valor no coincide con el total del pedido",
  "No vemos el dinero en la cuenta todavía",
  "El comprobante no corresponde a nuestra cuenta",
] as const;

/** "1.250.000" | "$ 1,250,000" → 1250000. */
function parseCopInput(raw: string): number {
  const digits = raw.replace(/[^\d]/g, "");
  return digits ? Number(digits) : 0;
}

function resolveNext(status: string): string | null {
  return normalizeOrderStatus(status) === "pending_payment"
    ? "confirmed"
    : nextFulfillmentStatus(status);
}

function shortAction(status: string): string | null {
  const next = resolveNext(status);
  if (!next) return null;
  const labels: Record<string, string> = {
    confirmed: "Confirmar",
    preparing: "Preparar",
    shipped: "Enviar",
    delivered: "Entregar",
  };
  return labels[next] ?? "Avanzar";
}

function needsManualVerify(row: OrderRow): boolean {
  return (
    row.payment.method === "manual" &&
    normalizeOrderStatus(row.status) === "pending_payment" &&
    Boolean(row.payment.proofUrl) &&
    row.payment.providerStatus !== "approved"
  );
}

function canCancelOrder(row: OrderRow): boolean {
  const s = normalizeOrderStatus(row.status);
  return (
    s === "pending_payment" ||
    s === "confirmed" ||
    s === "preparing" ||
    s === "shipped" ||
    s === "paid"
  );
}

function canEditOrder(row: OrderRow): boolean {
  const s = normalizeOrderStatus(row.status);
  return s !== "cancelled" && s !== "refunded";
}

function startOfDay(d: Date): Date {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}

function matchesDateFilter(createdAt: string, filter: OrdersDateFilter): boolean {
  if (filter === "all") return true;
  const created = new Date(createdAt).getTime();
  const now = Date.now();
  if (filter === "today") return created >= startOfDay(new Date()).getTime();
  if (filter === "7d") return created >= now - 7 * 24 * 60 * 60 * 1000;
  if (filter === "30d") return created >= now - 30 * 24 * 60 * 60 * 1000;
  return true;
}

function proofBucket(
  row: OrderRow
): "pending_review" | "awaiting_upload" | "verified" | "n/a" {
  if (row.payment.method !== "manual") return "n/a";
  if (row.payment.providerStatus === "approved") return "verified";
  if (row.payment.proofUrl) return "pending_review";
  return "awaiting_upload";
}

function whatsappHref(phone: string | null, reference: string): string | null {
  if (!phone) return null;
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;
  const withCountry = digits.startsWith("57") ? digits : `57${digits}`;
  const text = encodeURIComponent(
    `Hola, te escribimos de Gadget Technology por tu pedido ${reference}.`
  );
  return `https://wa.me/${withCountry}?text=${text}`;
}

type EditForm = {
  firstName: string;
  lastName: string;
  customerEmail: string;
  customerPhone: string;
  customerDocument: string;
  address: string;
  address2: string;
  city: string;
  region: string;
  notes: string;
};

function editFormFromOrder(row: OrderRow): EditForm {
  return {
    firstName: row.firstName ?? "",
    lastName: row.lastName ?? "",
    customerEmail: row.customerEmail ?? "",
    customerPhone: row.customerPhone ?? "",
    customerDocument: row.customerDocument ?? "",
    address: row.address ?? "",
    address2: row.address2 ?? "",
    city: row.city ?? "",
    region: row.region ?? "",
    notes: row.notes ?? "",
  };
}

function applyOrderOptimistic(
  state: OrderRow[],
  update: OptimisticOrderUpdate
): OrderRow[] {
  return state.map((row) => {
    if (row.id !== update.id) return row;
    if (update.type === "status") return { ...row, status: update.status };
    if (update.type === "payment") {
      return {
        ...row,
        payment: { ...row.payment, providerStatus: update.providerStatus },
        status:
          normalizeOrderStatus(row.status) === "pending_payment"
            ? "confirmed"
            : row.status,
      };
    }
    return { ...row, ...update.patch };
  });
}

const selectClass =
  "h-9 rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)] px-2.5 text-xs text-[var(--ops-text-primary)] outline-none focus:border-[var(--ops-accent)]/50";

const fieldClass =
  "h-9 w-full rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)] px-3 text-sm text-[var(--ops-text-primary)] outline-none focus:border-[var(--ops-accent)]/50";

const PAGE_SIZE = 50;

export function OrdersWorkspace({
  rows,
  byStatus,
  canWrite,
  initialListState = DEFAULT_ORDERS_LIST_STATE,
}: OrdersWorkspaceProps) {
  const [list, setList] = useState<OrdersListState>(initialListState);
  const [baseRows, setBaseRows] = useState(() => [...rows]);
  const [rowsSnapshot, setRowsSnapshot] = useState(rows);
  if (rows !== rowsSnapshot) {
    setRowsSnapshot(rows);
    setBaseRows([...rows]);
  }
  const [optimisticRows, applyOpt] = useOptimistic(
    baseRows,
    applyOrderOptimistic
  );
  const [justUpdatedId, setJustUpdatedId] = useState<string | null>(null);

  const [detail, setDetail] = useState<OrderRow | null>(null);
  const [advance, setAdvance] = useState<OrderRow | null>(null);
  const [verify, setVerifyTarget] = useState<OrderRow | null>(null);
  const [verifyMode, setVerifyMode] = useState<"approve" | "reject">("approve");
  const [verifyAmount, setVerifyAmount] = useState("");
  const [verifyBankRef, setVerifyBankRef] = useState("");
  const [verifyChecked, setVerifyChecked] = useState(false);
  const [rejectReason, setRejectReason] = useState("");

  function setVerify(target: OrderRow | null) {
    setVerifyTarget(target);
    setVerifyMode("approve");
    setVerifyAmount("");
    setVerifyBankRef("");
    setVerifyChecked(false);
    setRejectReason("");
  }

  function closeVerify() {
    setVerify(null);
  }
  const [editTarget, setEditTarget] = useState<OrderRow | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [cancelTarget, setCancelTarget] = useState<OrderRow | null>(null);
  const [cancelReason, setCancelReason] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    persistOrdersListState(list);
  }, [list]);

  function patchList(partial: Partial<OrdersListState>, resetPage = true) {
    setList((prev) => ({
      ...prev,
      ...partial,
      page:
        partial.page !== undefined
          ? partial.page
          : resetPage
            ? 1
            : prev.page,
    }));
  }

  const cities = useMemo(() => {
    const set = new Set<string>();
    for (const row of optimisticRows) {
      if (row.city) set.add(row.city);
    }
    return [...set].sort((a, b) => a.localeCompare(b, "es"));
  }, [optimisticRows]);

  const filtered = useMemo(() => {
    const q = list.query.trim().toLowerCase();
    return optimisticRows.filter((r) => {
      if (
        list.status &&
        normalizeOrderStatus(r.status) !== normalizeOrderStatus(list.status)
      ) {
        return false;
      }
      if (list.payment !== "all" && r.payment.method !== list.payment) {
        return false;
      }
      if (list.proof !== "all" && proofBucket(r) !== list.proof) {
        return false;
      }
      if (!matchesDateFilter(r.createdAt, list.date)) return false;
      if (
        list.city &&
        (r.city ?? "").toLowerCase() !== list.city.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.reference.toLowerCase().includes(q) ||
        (r.customerName ?? "").toLowerCase().includes(q) ||
        (r.customerDocument ?? "").toLowerCase().includes(q) ||
        (r.city ?? "").toLowerCase().includes(q) ||
        (r.customerEmail ?? "").toLowerCase().includes(q)
      );
    });
  }, [optimisticRows, list]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(Math.max(1, list.page), pageCount);
  const pageItems = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE
  );

  const activeFilterCount = [
    list.status,
    list.payment !== "all",
    list.proof !== "all",
    list.date !== "all",
    list.city,
    list.query,
  ].filter(Boolean).length;

  const clearFilters = () => {
    setList(DEFAULT_ORDERS_LIST_STATE);
  };

  const openEdit = (row: OrderRow) => {
    setEditTarget(row);
    setEditForm(editFormFromOrder(row));
  };

  const copyRef = async (reference: string) => {
    try {
      await navigator.clipboard.writeText(reference);
      toast.success("Referencia copiada");
    } catch {
      toast.error("No se pudo copiar");
    }
  };

  const flash = (id: string) => {
    setJustUpdatedId(id);
    window.setTimeout(() => setJustUpdatedId(null), 1600);
  };

  const liveRow = (id: string) =>
    optimisticRows.find((r) => r.id === id) ?? null;

  const sorting: SortingState = list.sort
    ? [{ id: list.sort, desc: list.dir === "desc" }]
    : [];

  const columns = useMemo<OpsTanStackColumnDef<OrderRow>[]>(
    () => [
      {
        id: "reference",
        accessorKey: "reference",
        header: "Referencia",
        cell: ({ row }) => (
          <div className="min-w-0">
            <p className="truncate font-medium text-[var(--ops-accent)]">
              {row.original.reference}
            </p>
            <p className="mt-0.5 truncate text-[11px] text-[var(--ops-text-tertiary)]">
              {row.original.customerName}
              {row.original.city ? ` · ${row.original.city}` : ""}
            </p>
          </div>
        ),
      },
      {
        id: "payment",
        accessorFn: (r) => r.payment.methodLabel,
        header: "Pago",
        cell: ({ row }) => {
          const view = getOrderPresentation(row.original.status, {
            method: row.original.payment.method,
            providerStatus: row.original.payment.providerStatus,
            proofUrl: row.original.payment.proofUrl,
            approvedAt: row.original.payment.approvedAt,
          });
          return (
            <div className="min-w-0">
              <p className="text-sm">{row.original.payment.methodLabel}</p>
              <p className="text-[10px] leading-snug text-[var(--ops-text-tertiary)]">
                {view.moneyLabel}
              </p>
            </div>
          );
        },
      },
      {
        id: "status",
        accessorKey: "status",
        header: "Estado",
        cell: ({ row }) => {
          const view = getOrderPresentation(row.original.status, {
            method: row.original.payment.method,
            providerStatus: row.original.payment.providerStatus,
            proofUrl: row.original.payment.proofUrl,
            approvedAt: row.original.payment.approvedAt,
          });
          return (
            <div className="min-w-0">
              <Badge variant={view.badgeVariant}>{view.primaryLabel}</Badge>
              <p className="mt-1 max-w-[11rem] text-[10px] leading-snug text-[var(--ops-text-tertiary)]">
                {view.detailLabel}
              </p>
            </div>
          );
        },
      },
      {
        id: "items",
        accessorKey: "itemCount",
        header: "Uds",
        cell: ({ row }) => (
          <span className="ops-mono">{row.original.itemCount}</span>
        ),
      },
      {
        id: "subtotal",
        accessorKey: "subtotalCop",
        header: "Total",
        cell: ({ row }) => (
          <span className="ops-mono font-semibold">
            {formatMoney(row.original.subtotalCop)}
          </span>
        ),
      },
      {
        id: "created",
        accessorKey: "createdAt",
        header: "Creado",
        cell: ({ row }) => (
          <span className="text-[var(--ops-text-secondary)]">
            {formatOpsDateTime(row.original.createdAt)}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      {byStatus.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {byStatus.map((entry) => {
            const active =
              list.status !== "" &&
              normalizeOrderStatus(list.status) ===
                normalizeOrderStatus(entry.status);
            return (
              <OpsMetricCard
                key={entry.status}
                label={getOrderStatusAdminLabel(entry.status)}
                value={entry.count}
                active={active}
                hint={`Pedidos en este estado. Tocá para filtrar el listado. Tocá de nuevo para quitar el filtro.`}
                onClick={() =>
                  patchList({
                    status:
                      list.status &&
                      normalizeOrderStatus(list.status) ===
                        normalizeOrderStatus(entry.status)
                        ? ""
                        : entry.status,
                  })
                }
              />
            );
          })}
        </div>
      ) : null}

      <OpsPanel
        title="Pedidos"
        description={
          activeFilterCount > 0
            ? `${filtered.length} de ${optimisticRows.length} · ${activeFilterCount} filtro${activeFilterCount > 1 ? "s" : ""}`
            : `${filtered.length} recientes`
        }
        action={
          activeFilterCount > 0 ? (
            <OpsActionButton variant="ghost" onClick={clearFilters}>
              Limpiar filtros
            </OpsActionButton>
          ) : null
        }
      >
        <div className="mb-4 flex flex-wrap items-end gap-2.5 border-b border-[var(--ops-border)] pb-4">
          <label className="flex min-w-[8rem] flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
              Pago
            </span>
            <select
              className={selectClass}
              value={list.payment}
              onChange={(e) =>
                patchList({
                  payment: e.target.value as OrdersPaymentFilter,
                })
              }
            >
              <option value="all">Todos</option>
              <option value="wompi">Wompi</option>
              <option value="manual">Verificación manual</option>
              <option value="cod">Contraentrega</option>
            </select>
          </label>
          <label className="flex min-w-[10rem] flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
              Comprobante
            </span>
            <select
              className={selectClass}
              value={list.proof}
              onChange={(e) =>
                patchList({ proof: e.target.value as OrdersProofFilter })
              }
            >
              <option value="all">Cualquiera</option>
              <option value="pending_review">En revisión</option>
              <option value="awaiting_upload">Sin adjuntar</option>
              <option value="verified">Verificado</option>
            </select>
          </label>
          <label className="flex min-w-[8rem] flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
              Fecha
            </span>
            <select
              className={selectClass}
              value={list.date}
              onChange={(e) =>
                patchList({ date: e.target.value as OrdersDateFilter })
              }
            >
              <option value="all">Todas</option>
              <option value="today">Hoy</option>
              <option value="7d">Últimos 7 días</option>
              <option value="30d">Últimos 30 días</option>
            </select>
          </label>
          <label className="flex min-w-[9rem] flex-col gap-1">
            <span className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
              Ciudad
            </span>
            <select
              className={selectClass}
              value={list.city}
              onChange={(e) => patchList({ city: e.target.value })}
            >
              <option value="">Todas</option>
              {cities.map((city) => (
                <option key={city} value={city}>
                  {city}
                </option>
              ))}
            </select>
          </label>
        </div>

        <OpsTanStackTable
          columns={columns}
          data={pageItems}
          getRowId={(row) => row.id}
          searchable
          searchPlaceholder="Buscar referencia, cliente, documento o ciudad…"
          searchValue={list.query}
          onSearch={(q) => patchList({ query: q })}
          sorting={sorting}
          manualSorting
          onSortingChange={(next) => {
            const first = next[0];
            patchList({
              sort: first?.id ?? "",
              dir: first?.desc ? "desc" : "asc",
            });
          }}
          justUpdatedId={justUpdatedId}
          onRowClick={(row) => setDetail(liveRow(row.id) ?? row)}
          emptyState={{
            title: "Sin pedidos",
            description:
              activeFilterCount > 0
                ? "Ningún pedido coincide con los filtros."
                : "Todavía no hay pedidos registrados.",
          }}
          pagination={{
            page: safePage,
            pageSize: PAGE_SIZE,
            total: filtered.length,
            onPageChange: (p) => patchList({ page: p }, false),
          }}
          rowActions={(row) => {
            const current = liveRow(row.id) ?? row;
            const wa = whatsappHref(current.customerPhone, current.reference);
            return (
              <div className="flex flex-wrap items-center justify-end gap-1">
                <OpsActionButton
                  variant="ghost"
                  className="!px-2"
                  title="Copiar referencia"
                  aria-label="Copiar referencia"
                  onClick={() => void copyRef(current.reference)}
                >
                  <Copy className="size-3.5" aria-hidden />
                </OpsActionButton>
                {wa ? (
                  <OpsActionButton
                    variant="ghost"
                    className="!px-2"
                    href={wa}
                    title="WhatsApp"
                    aria-label="WhatsApp"
                  >
                    <MessageCircle className="size-3.5" aria-hidden />
                  </OpsActionButton>
                ) : null}
                {canWrite && canEditOrder(current) ? (
                  <OpsActionButton
                    variant="ghost"
                    className="!px-2"
                    title="Editar"
                    aria-label="Editar"
                    onClick={() => openEdit(current)}
                  >
                    <Pencil className="size-3.5" aria-hidden />
                  </OpsActionButton>
                ) : null}
                {canWrite && canCancelOrder(current) ? (
                  <OpsActionButton
                    variant="ghost"
                    className="!px-2 text-[var(--ops-warning)]"
                    title="Cancelar pedido"
                    aria-label="Cancelar pedido"
                    onClick={() => {
                      setCancelTarget(current);
                      setCancelReason("");
                    }}
                  >
                    <Trash2 className="size-3.5" aria-hidden />
                  </OpsActionButton>
                ) : null}
                {canWrite ? (
                  needsManualVerify(current) ? (
                    <OpsActionButton
                      variant="primary"
                      onClick={() => setVerify(current)}
                    >
                      Verificar
                    </OpsActionButton>
                  ) : current.payment.method === "manual" &&
                    normalizeOrderStatus(current.status) ===
                      "pending_payment" ? (
                    <OpsActionButton
                      variant="soft"
                      onClick={() => setDetail(current)}
                    >
                      Ver
                    </OpsActionButton>
                  ) : shortAction(current.status) ? (
                    <OpsActionButton
                      variant="primary"
                      onClick={() => setAdvance(current)}
                    >
                      {shortAction(current.status)}
                    </OpsActionButton>
                  ) : null
                ) : null}
              </div>
            );
          }}
        />
      </OpsPanel>

      <OpsFormSheet
        open={Boolean(detail)}
        onOpenChange={(open) => {
          if (!open) setDetail(null);
        }}
        title={detail?.reference ?? "Pedido"}
        description={
          detail
            ? `${detail.customerName} · ${formatMoney(detail.subtotalCop)}`
            : undefined
        }
        className="!max-w-2xl"
        footer={
          detail ? (
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap gap-2">
                <OpsActionButton
                  variant="ghost"
                  onClick={() => void copyRef(detail.reference)}
                >
                  Copiar ref.
                </OpsActionButton>
                {canWrite && canEditOrder(detail) ? (
                  <OpsActionButton
                    variant="ghost"
                    onClick={() => openEdit(detail)}
                  >
                    Editar
                  </OpsActionButton>
                ) : null}
                {canWrite && canCancelOrder(detail) ? (
                  <OpsActionButton
                    variant="ghost"
                    className="text-[var(--ops-warning)]"
                    onClick={() => {
                      setCancelTarget(detail);
                      setCancelReason("");
                    }}
                  >
                    Cancelar
                  </OpsActionButton>
                ) : null}
              </div>
              {canWrite ? (
                needsManualVerify(detail) ? (
                  <OpsActionButton
                    variant="primary"
                    size="md"
                    onClick={() => {
                      setVerify(detail);
                      setDetail(null);
                    }}
                  >
                    Verificar comprobante
                  </OpsActionButton>
                ) : detail.payment.method === "manual" &&
                  normalizeOrderStatus(detail.status) === "pending_payment" ? (
                  <p className="text-xs text-[var(--ops-text-tertiary)]">
                    Esperando comprobante del cliente.
                  </p>
                ) : shortAction(detail.status) ? (
                  <OpsActionButton
                    variant="primary"
                    size="md"
                    onClick={() => {
                      setAdvance(detail);
                      setDetail(null);
                    }}
                  >
                    {shortAction(detail.status)}
                  </OpsActionButton>
                ) : null
              ) : null}
            </div>
          ) : undefined
        }
      >
        {detail ? (
          <OrderDetailView order={liveRow(detail.id) ?? detail} />
        ) : null}
      </OpsFormSheet>

      <OpsFormSheet
        open={Boolean(editTarget && editForm)}
        onOpenChange={(open) => {
          if (!open) {
            setEditTarget(null);
            setEditForm(null);
          }
        }}
        title="Editar pedido"
        description={
          editTarget
            ? `${editTarget.reference} · contacto y dirección`
            : undefined
        }
        className="!max-w-lg"
        footer={
          <div className="flex justify-end gap-2">
            <OpsActionButton
              variant="ghost"
              onClick={() => {
                setEditTarget(null);
                setEditForm(null);
              }}
            >
              Cerrar
            </OpsActionButton>
            <OpsActionButton
              variant="primary"
              disabled={pending || !editTarget || !editForm}
              onClick={() => {
                if (!editTarget || !editForm) return;
                const id = editTarget.id;
                const patch: Partial<OrderRow> = {
                  firstName: editForm.firstName,
                  lastName: editForm.lastName,
                  customerEmail: editForm.customerEmail,
                  customerPhone: editForm.customerPhone,
                  customerDocument: editForm.customerDocument,
                  address: editForm.address,
                  address2: editForm.address2,
                  city: editForm.city,
                  region: editForm.region,
                  notes: editForm.notes,
                  customerName:
                    `${editForm.firstName} ${editForm.lastName}`.trim(),
                };
                startTransition(async () => {
                  applyOpt({ type: "details", id, patch });
                  const result = await updateOrderDetailsAction({
                    orderId: id,
                    ...editForm,
                  });
                  if (!result.ok) {
                    toast.error(result.error);
                    return;
                  }
                  setBaseRows((prev) =>
                    prev.map((r) => (r.id === id ? { ...r, ...patch } : r))
                  );
                  flash(id);
                  toast.success("Datos actualizados");
                  setEditTarget(null);
                  setEditForm(null);
                  setDetail(null);
                });
              }}
            >
              {pending ? "…" : "Guardar"}
            </OpsActionButton>
          </div>
        }
      >
        {editForm ? (
          <div className="grid gap-3 sm:grid-cols-2">
            {(
              [
                ["firstName", "Nombre"],
                ["lastName", "Apellido"],
                ["customerDocument", "Documento"],
                ["customerPhone", "Teléfono"],
                ["customerEmail", "Email"],
                ["city", "Ciudad"],
                ["region", "Departamento"],
                ["address", "Dirección"],
                ["address2", "Complemento"],
                ["notes", "Notas"],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className={
                  key === "address" ||
                  key === "address2" ||
                  key === "notes" ||
                  key === "customerEmail"
                    ? "sm:col-span-2"
                    : undefined
                }
              >
                <span className="mb-1 block text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                  {label}
                </span>
                {key === "notes" ? (
                  <textarea
                    className="min-h-[4.5rem] w-full rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)] px-3 py-2 text-sm outline-none focus:border-[var(--ops-accent)]/50"
                    value={editForm[key]}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, [key]: e.target.value } : prev
                      )
                    }
                  />
                ) : (
                  <input
                    className={fieldClass}
                    value={editForm[key]}
                    onChange={(e) =>
                      setEditForm((prev) =>
                        prev ? { ...prev, [key]: e.target.value } : prev
                      )
                    }
                  />
                )}
              </label>
            ))}
          </div>
        ) : null}
      </OpsFormSheet>

      <OpsFormSheet
        open={Boolean(cancelTarget)}
        onOpenChange={(open) => {
          if (!open) setCancelTarget(null);
        }}
        title="Cancelar pedido"
        description="No se borra el historial: el pedido pasa a Cancelado y se liberan reservas de inventario."
        footer={
          <div className="flex justify-end gap-2">
            <OpsActionButton
              variant="ghost"
              onClick={() => setCancelTarget(null)}
            >
              Volver
            </OpsActionButton>
            <OpsActionButton
              variant="primary"
              disabled={pending || !cancelTarget}
              className="!bg-[var(--ops-warning)] !text-[#080809]"
              onClick={() => {
                if (!cancelTarget) return;
                const id = cancelTarget.id;
                const reference = cancelTarget.reference;
                const previous = cancelTarget.status;
                startTransition(async () => {
                  applyOpt({ type: "status", id, status: "cancelled" });
                  const result = await cancelOrderAction({
                    orderId: id,
                    reason: cancelReason.trim() || undefined,
                  });
                  if (!result.ok) {
                    toast.error(result.error);
                    return;
                  }
                  setBaseRows((prev) =>
                    prev.map((r) =>
                      r.id === id ? { ...r, status: "cancelled" } : r
                    )
                  );
                  flash(id);
                  toast.success(`${reference} cancelado`, {
                    action: {
                      label: "Deshacer",
                      onClick: () => {
                        toast.message(
                          `El estado previo era «${getOrderStatusAdminLabel(previous)}». Contactá soporte si necesitás revertir.`
                        );
                      },
                    },
                  });
                  setCancelTarget(null);
                  setDetail(null);
                });
              }}
            >
              {pending ? "…" : "Confirmar cancelación"}
            </OpsActionButton>
          </div>
        }
      >
        {cancelTarget ? (
          <div className="space-y-4 text-sm">
            <p className="ops-mono font-medium text-[var(--ops-accent)]">
              {cancelTarget.reference}
            </p>
            <p className="text-[var(--ops-text-secondary)]">
              {cancelTarget.customerName} ·{" "}
              {formatMoney(cancelTarget.subtotalCop)}
            </p>
            <label className="block">
              <span className="mb-1 block text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                Motivo (opcional)
              </span>
              <Input
                value={cancelReason}
                onChange={(e) => setCancelReason(e.target.value)}
                placeholder="Ej. cliente desistió, error de dirección…"
                maxLength={280}
              />
            </label>
          </div>
        ) : null}
      </OpsFormSheet>

      <OpsFormSheet
        open={Boolean(verify)}
        onOpenChange={(open) => {
          if (!open) closeVerify();
        }}
        title={verifyMode === "approve" ? "Validar transferencia" : "Rechazar comprobante"}
        description={
          verifyMode === "approve"
            ? "La captura no prueba el pago. Aprobá solo si el dinero ya figura en el extracto del banco."
            : "El pedido sigue apartado y el cliente recibe el motivo por correo para subir otro."
        }
        footer={
          <div className="flex flex-wrap justify-between gap-2">
            <OpsActionButton
              variant="ghost"
              onClick={() =>
                setVerifyMode((mode) => (mode === "approve" ? "reject" : "approve"))
              }
            >
              {verifyMode === "approve" ? "Rechazar comprobante" : "Volver a validar"}
            </OpsActionButton>
            <div className="flex gap-2">
              <OpsActionButton variant="ghost" onClick={closeVerify}>
                Cancelar
              </OpsActionButton>
              {verifyMode === "approve" ? (
                <OpsActionButton
                  variant="primary"
                  disabled={
                    pending ||
                    !verify ||
                    !verifyChecked ||
                    parseCopInput(verifyAmount) <= 0 ||
                    verifyBankRef.trim().length < 4
                  }
                  onClick={() => {
                    if (!verify) return;
                    const id = verify.id;
                    const reference = verify.reference;
                    const receivedAmountCop = parseCopInput(verifyAmount);
                    if (receivedAmountCop !== verify.subtotalCop) {
                      toast.error(
                        `El monto no coincide: el pedido es por ${formatMoney(verify.subtotalCop)}.`
                      );
                      return;
                    }
                    startTransition(async () => {
                      applyOpt({
                        type: "payment",
                        id,
                        providerStatus: "approved",
                      });
                      const result = await verifyManualPaymentAction({
                        orderId: id,
                        receivedAmountCop,
                        bankReference: verifyBankRef.trim(),
                      });
                      if (!result.ok) {
                        toast.error(result.error);
                        return;
                      }
                      setBaseRows((prev) =>
                        prev.map((r) =>
                          r.id === id
                            ? {
                                ...r,
                                payment: {
                                  ...r.payment,
                                  providerStatus: "approved",
                                  bankReference: verifyBankRef.trim(),
                                  verifiedAmountCop: receivedAmountCop,
                                },
                                status:
                                  normalizeOrderStatus(r.status) ===
                                  "pending_payment"
                                    ? "confirmed"
                                    : r.status,
                              }
                            : r
                        )
                      );
                      flash(id);
                      toast.success(`${reference} · pago verificado`);
                      closeVerify();
                    });
                  }}
                >
                  {pending ? "…" : "Aprobar pago"}
                </OpsActionButton>
              ) : (
                <OpsActionButton
                  variant="primary"
                  disabled={pending || !verify || rejectReason.trim().length < 5}
                  onClick={() => {
                    if (!verify) return;
                    const id = verify.id;
                    const reference = verify.reference;
                    const reason = rejectReason.trim();
                    startTransition(async () => {
                      const result = await rejectManualPaymentProofAction({
                        orderId: id,
                        reason,
                      });
                      if (!result.ok) {
                        toast.error(result.error);
                        return;
                      }
                      setBaseRows((prev) =>
                        prev.map((r) =>
                          r.id === id
                            ? {
                                ...r,
                                payment: {
                                  ...r.payment,
                                  proofUrl: null,
                                  proofRejectedAt: new Date().toISOString(),
                                  proofRejectionReason: reason,
                                },
                              }
                            : r
                        )
                      );
                      flash(id);
                      toast.success(`${reference} · comprobante rechazado, cliente avisado`);
                      closeVerify();
                    });
                  }}
                >
                  {pending ? "…" : "Rechazar y avisar"}
                </OpsActionButton>
              )}
            </div>
          </div>
        }
      >
        {verify ? (
          <div className="space-y-4 text-sm">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="ops-mono font-medium text-[var(--ops-accent)]">
                {verify.reference}
              </p>
              <p className="text-[var(--ops-text-secondary)]">
                {verify.customerName} · CC {verify.customerDocument ?? "—"}
              </p>
            </div>

            {verify.payment.proofDuplicateOf.length > 0 ? (
              <p
                role="alert"
                className="rounded-[var(--ops-radius-md)] border border-[var(--ops-danger,#ef4444)]/50 bg-[var(--ops-danger,#ef4444)]/10 px-3 py-2 text-xs font-medium"
              >
                Este mismo archivo ya se subió en{" "}
                {verify.payment.proofDuplicateOf.join(", ")}. Muy probable
                comprobante reutilizado: no apruebes sin ver una transacción
                distinta en el banco.
              </p>
            ) : null}

            {verifyMode === "approve" ? (
              <div className="space-y-3 rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--gt-bg)]/50 px-3.5 py-3">
                <p className="text-xs leading-relaxed text-[var(--ops-text-secondary)]">
                  1. Abrí el comprobante y la app del banco. 2. Buscá un ingreso
                  de exactamente{" "}
                  <span className="ops-mono font-semibold text-[var(--ops-text-primary,inherit)]">
                    {formatMoney(verify.subtotalCop)}
                  </span>{" "}
                  con fecha posterior al pedido. 3. Copiá el número de la
                  transacción tal como lo muestra el banco.
                </p>
                <label className="block">
                  <span className="mb-1 block text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                    Monto que ves acreditado en el banco (COP)
                  </span>
                  <Input
                    inputMode="numeric"
                    autoComplete="off"
                    value={verifyAmount}
                    onChange={(e) => setVerifyAmount(e.target.value)}
                    placeholder={String(verify.subtotalCop)}
                  />
                </label>
                <label className="block">
                  <span className="mb-1 block text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                    N.º de transacción / aprobación del banco
                  </span>
                  <Input
                    autoComplete="off"
                    value={verifyBankRef}
                    onChange={(e) => setVerifyBankRef(e.target.value)}
                    placeholder="Ej. 0012345678 o M1234567"
                    maxLength={64}
                  />
                </label>
                <label className="flex items-start gap-2 text-xs">
                  <input
                    type="checkbox"
                    className="mt-0.5"
                    checked={verifyChecked}
                    onChange={(e) => setVerifyChecked(e.target.checked)}
                  />
                  <span>
                    Confirmo que vi el dinero en el extracto de la cuenta, no
                    solo en la captura del cliente.
                  </span>
                </label>
              </div>
            ) : (
              <div className="space-y-2 rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--gt-bg)]/50 px-3.5 py-3">
                <p className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                  Motivo para el cliente
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {REJECT_REASONS.map((reason) => (
                    <button
                      key={reason}
                      type="button"
                      className="rounded-full border border-[var(--ops-border)] px-2.5 py-1 text-[11px] hover:border-[var(--ops-accent)]/50"
                      onClick={() => setRejectReason(reason)}
                    >
                      {reason}
                    </button>
                  ))}
                </div>
                <Input
                  value={rejectReason}
                  onChange={(e) => setRejectReason(e.target.value)}
                  placeholder="Ej. el valor transferido no coincide con el total"
                  maxLength={280}
                />
              </div>
            )}

            <OrderDetailView order={verify} showCustomer={false} />
          </div>
        ) : null}
      </OpsFormSheet>

      <OpsFormSheet
        open={Boolean(advance)}
        onOpenChange={(open) => {
          if (!open) setAdvance(null);
        }}
        title="Confirmar avance"
        description="El cliente puede recibir aviso por correo."
        footer={
          <div className="flex justify-end gap-2">
            <OpsActionButton variant="ghost" onClick={() => setAdvance(null)}>
              Cancelar
            </OpsActionButton>
            <OpsActionButton
              variant="primary"
              disabled={pending || !advance}
              onClick={() => {
                if (!advance) return;
                const id = advance.id;
                const reference = advance.reference;
                const next = resolveNext(advance.status);
                if (!next) return;
                startTransition(async () => {
                  applyOpt({ type: "status", id, status: next });
                  const result = await advanceOrderStatusAction({
                    orderId: id,
                  });
                  if (!result.ok) {
                    toast.error(result.error);
                    return;
                  }
                  setBaseRows((prev) =>
                    prev.map((r) =>
                      r.id === id ? { ...r, status: next } : r
                    )
                  );
                  flash(id);
                  toast.success(
                    `${reference} → ${getOrderStatusAdminLabel(next)}`
                  );
                  setAdvance(null);
                });
              }}
            >
              {pending ? "…" : "Confirmar"}
            </OpsActionButton>
          </div>
        }
      >
        {advance ? (
          <div className="rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] p-4 text-sm">
            <p className="ops-mono font-medium">{advance.reference}</p>
            <p className="mt-1 text-xs text-[var(--ops-text-tertiary)]">
              {advance.payment.methodLabel}
              {advance.payment.method === "cod"
                ? " · sin cobro online"
                : advance.payment.providerStatus === "approved"
                  ? " · cobrado"
                  : ""}
            </p>
            <div className="mt-4 flex items-center gap-3">
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                  Actual
                </p>
                <p className="mt-1 font-medium">
                  {getOrderStatusAdminLabel(advance.status)}
                </p>
              </div>
              <span className="text-[var(--ops-text-tertiary)]" aria-hidden>
                →
              </span>
              <div>
                <p className="text-[11px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                  Siguiente
                </p>
                <p className="mt-1 font-medium text-[var(--ops-accent)]">
                  {getOrderStatusAdminLabel(resolveNext(advance.status) ?? "")}
                </p>
              </div>
            </div>
          </div>
        ) : null}
      </OpsFormSheet>
    </div>
  );
}
