"use client";

import { useEffect, useMemo, useState, type ReactNode } from "react";
import { motion } from "framer-motion";
import {
  Copy,
  History,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Star,
  UserRound,
} from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import {
  OrderLineItems,
  OrderPaymentBlock,
  formatOpsDateShort,
  formatOpsDateTime,
  orderStatusBadgeVariant,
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
import { cn } from "@/lib/cn";
import { replaceListUrl, setParamIf } from "@/lib/ops/listState";
import { durations, easeOut, fadeSlideUp, staggerContainer } from "@/lib/motion/presets";
import type {
  CustomerOrderRow,
  CustomerRow,
} from "@/lib/dashboard/queries.server";
import { getOrderPresentation } from "@/modules/commerce/orderDisplay";
import {
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";

const CUSTOMERS_PATH = "/dashboard/customers";

export type CustomersFilter = "all" | "repeat";

type PanelView = "profile" | "history";
type HistoryBucket = "all" | "open" | "delivered" | "closed";
type CustomerSegment = "nuevo" | "recurrente" | "vip";

interface CustomersWorkspaceProps {
  rows: readonly CustomerRow[];
  totalCustomers: number;
  totalOrders: number;
  repeatCustomers: number;
  totalRevenueCop: number;
  initialFilter?: CustomersFilter;
}

function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0]!.slice(0, 2).toUpperCase();
  return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
}

function persistFilter(filter: CustomersFilter) {
  const params = new URLSearchParams();
  setParamIf(params, "filter", filter, "all");
  replaceListUrl(CUSTOMERS_PATH, params.toString());
}

function customerSegment(customer: CustomerRow): CustomerSegment {
  if (customer.orderCount >= 4) return "vip";
  if (customer.orderCount >= 2) return "recurrente";
  return "nuevo";
}

function segmentLabel(segment: CustomerSegment): string {
  if (segment === "vip") return "VIP";
  if (segment === "recurrente") return "Recurrente";
  return "Nuevo";
}

function segmentBadgeVariant(
  segment: CustomerSegment
): "secondary" | "default" | "warning" {
  if (segment === "vip") return "warning";
  if (segment === "recurrente") return "default";
  return "secondary";
}

function relativeAgo(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(ms)) return formatOpsDateShort(iso);
  const days = Math.max(0, Math.floor(ms / 86_400_000));
  if (days < 1) return "Hoy";
  if (days === 1) return "Ayer";
  if (days < 30) return `Hace ${days} días`;
  const months = Math.floor(days / 30);
  if (months === 1) return "Hace 1 mes";
  if (months < 12) return `Hace ${months} meses`;
  const years = Math.floor(days / 365);
  return years <= 1 ? "Hace 1 año" : `Hace ${years} años`;
}

function firstNameOf(name: string): string {
  return name.trim().split(/\s+/).filter(Boolean)[0] ?? "";
}

function phoneToWa(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 7) return null;
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  if (digits.startsWith("57")) return digits;
  return `57${digits}`;
}

function customerWhatsappHref(customer: CustomerRow): string | null {
  if (!customer.phone) return null;
  const e164 = phoneToWa(customer.phone);
  if (!e164) return null;
  const first = firstNameOf(customer.displayName);
  const greeting = first ? `Hola ${first},` : "Hola,";
  const text = encodeURIComponent(
    `${greeting} te escribimos de Gadget Technology.`
  );
  return `https://wa.me/${e164}?text=${text}`;
}

function orderWhatsappHref(phone: string | null, reference: string): string | null {
  if (!phone) return null;
  const e164 = phoneToWa(phone);
  if (!e164) return null;
  const text = encodeURIComponent(
    `Hola, te escribimos de Gadget Technology por tu pedido ${reference}.`
  );
  return `https://wa.me/${e164}?text=${text}`;
}

function preferredPaymentLabel(orders: readonly CustomerOrderRow[]): string | null {
  const counts = new Map<string, number>();
  for (const order of orders) {
    const label = order.payment.methodLabel;
    if (!label) continue;
    counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  let best: string | null = null;
  let max = 0;
  for (const [label, count] of counts) {
    if (count > max) {
      max = count;
      best = label;
    }
  }
  return best;
}

function orderHistoryBucket(status: string): Exclude<HistoryBucket, "all"> {
  const s = normalizeOrderStatus(status);
  if (s === "delivered") return "delivered";
  if (s === "cancelled" || s === "refunded") return "closed";
  return "open";
}

function groupOrdersByMonth(
  orders: readonly CustomerOrderRow[]
): Array<{ key: string; label: string; orders: CustomerOrderRow[] }> {
  const groups: Array<{ key: string; label: string; orders: CustomerOrderRow[] }> =
    [];
  const index = new Map<string, number>();
  for (const order of orders) {
    const date = new Date(order.createdAt);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    const raw = new Intl.DateTimeFormat("es-CO", {
      month: "long",
      year: "numeric",
    }).format(date);
    const label = raw.charAt(0).toUpperCase() + raw.slice(1);
    const existing = index.get(key);
    if (existing === undefined) {
      index.set(key, groups.length);
      groups.push({ key, label, orders: [order] });
    } else {
      groups[existing]!.orders.push(order);
    }
  }
  return groups;
}

async function copyText(value: string, label: string) {
  try {
    await navigator.clipboard.writeText(value);
    toast.success(`${label} copiado`);
  } catch {
    toast.error("No se pudo copiar");
  }
}

export function CustomersWorkspace({
  rows,
  totalCustomers,
  totalOrders,
  repeatCustomers,
  totalRevenueCop,
  initialFilter = "all",
}: CustomersWorkspaceProps) {
  const [selected, setSelected] = useState<CustomerRow | null>(null);
  const [panelView, setPanelView] = useState<PanelView>("profile");
  const [filter, setFilter] = useState<CustomersFilter>(initialFilter);
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);
  const [historyBucket, setHistoryBucket] = useState<HistoryBucket>("all");

  useEffect(() => {
    persistFilter(filter);
  }, [filter]);

  const filtered = useMemo(() => {
    if (filter === "repeat") return rows.filter((r) => r.orderCount >= 2);
    return [...rows];
  }, [rows, filter]);

  const avgTicket =
    totalOrders > 0 ? Math.round(totalRevenueCop / totalOrders) : 0;

  function openProfile(row: CustomerRow) {
    setSelected(row);
    setPanelView("profile");
    setExpandedOrderId(null);
    setHistoryBucket("all");
  }

  function openHistory(row: CustomerRow) {
    setSelected(row);
    setPanelView("history");
    setExpandedOrderId(row.orders[0]?.id ?? null);
    setHistoryBucket("all");
  }

  function closePanel() {
    setSelected(null);
    setPanelView("profile");
    setExpandedOrderId(null);
    setHistoryBucket("all");
  }

  const columns = useMemo<OpsTanStackColumnDef<CustomerRow>[]>(
    () => [
      {
        id: "customer",
        header: "Cliente",
        cell: ({ row }) => {
          const segment = customerSegment(row.original);
          return (
            <div className="flex items-center gap-3">
              <span
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-[var(--ops-accent-subtle)] text-[11px] font-bold text-[var(--ops-accent)]"
                aria-hidden
              >
                {initials(row.original.displayName)}
              </span>
              <div className="min-w-0">
                <p className="truncate font-medium">{row.original.displayName}</p>
                <p className="truncate text-xs text-[var(--ops-text-tertiary)]">
                  {row.original.document
                    ? `CC ${row.original.document}`
                    : "Sin documento"}
                </p>
                {segment !== "nuevo" ? (
                  <Badge
                    variant={segmentBadgeVariant(segment)}
                    className="mt-1"
                  >
                    {segmentLabel(segment)}
                  </Badge>
                ) : null}
              </div>
            </div>
          );
        },
      },
      {
        id: "contact",
        header: "Contacto",
        cell: ({ row }) => (
          <div className="min-w-0 text-sm">
            <p className="truncate">
              {row.original.email ?? (
                <span className="text-[var(--ops-text-tertiary)]">·</span>
              )}
            </p>
            <p className="mt-0.5 truncate text-xs text-[var(--ops-text-tertiary)]">
              {row.original.phone ?? "·"}
            </p>
          </div>
        ),
      },
      {
        id: "location",
        header: "Ciudad",
        cell: ({ row }) => (
          <span className="text-[var(--ops-text-secondary)]">
            {[row.original.city, row.original.region].filter(Boolean).join(", ") ||
              "·"}
          </span>
        ),
      },
      {
        id: "account",
        header: "Cuenta",
        cell: ({ row }) => (
          <span className="text-sm text-[var(--ops-text-secondary)]">
            {row.original.hasAccount ? "Registrada" : "Guest"}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <motion.div
        className="grid grid-cols-2 gap-3 lg:grid-cols-4"
        variants={staggerContainer}
        initial="initial"
        animate="animate"
      >
        {[
          {
            id: "all" as const,
            label: "Clientes",
            value: totalCustomers.toLocaleString("es-CO"),
            clickable: true,
            hint: "Personas que compraron o dejaron datos en checkout. Tocá para ver todas.",
          },
          {
            id: "repeat" as const,
            label: "Recurrentes",
            value: repeatCustomers.toLocaleString("es-CO"),
            clickable: true,
            hint: "Dos pedidos o más. Tocá para filtrar.",
          },
          {
            id: "orders" as const,
            label: "Pedidos",
            value: totalOrders.toLocaleString("es-CO"),
            clickable: false,
            hint: "Total de pedidos de esos clientes.",
          },
          {
            id: "ticket" as const,
            label: "Ticket prom.",
            value: formatMoney(avgTicket),
            clickable: false,
            hint: "Valor promedio por pedido.",
          },
        ].map((kpi) => (
          <motion.div key={kpi.label} variants={fadeSlideUp}>
            <OpsMetricCard
              label={kpi.label}
              value={kpi.value}
              hint={kpi.hint}
              active={kpi.clickable && filter === kpi.id}
              onClick={
                kpi.clickable
                  ? () =>
                      setFilter((prev) =>
                        kpi.id === "repeat"
                          ? prev === "repeat"
                            ? "all"
                            : "repeat"
                          : "all"
                      )
                  : undefined
              }
            />
          </motion.div>
        ))}
      </motion.div>

      <OpsPanel
        title="Directorio"
        description={
          filter === "repeat"
            ? "Clientes con 2 o más pedidos. Tocá la fila para la ficha; Historial abre los pedidos."
            : `${filtered.length} perfiles de checkout. Tocá la fila para la ficha.`
        }
        action={
          filter !== "all" ? (
            <OpsActionButton variant="ghost" onClick={() => setFilter("all")}>
              Quitar filtro
            </OpsActionButton>
          ) : null
        }
      >
        <OpsTanStackTable
          columns={columns}
          data={filtered}
          getRowId={(row) => row.id}
          searchable
          searchPlaceholder="Buscar nombre, documento, email, teléfono o ciudad…"
          onRowClick={openProfile}
          emptyState={{
            title: "Sin clientes",
            description:
              "Cuando lleguen pedidos con documento, email o teléfono, aparecerán acá.",
          }}
          rowActions={(row) => (
            <OpsActionButton
              variant="soft"
              onClick={() => openHistory(row)}
              title="Historial de pedidos"
              className="whitespace-nowrap"
              aria-label={`Historial de pedidos de ${row.displayName}`}
            >
              <History className="size-3.5" aria-hidden />
              Historial
            </OpsActionButton>
          )}
        />
      </OpsPanel>

      <OpsFormSheet
        open={Boolean(selected)}
        onOpenChange={(open) => {
          if (!open) closePanel();
        }}
        title={selected?.displayName ?? "Cliente"}
        description={
          selected
            ? panelView === "history"
              ? `Historial · ${selected.orderCount} ${selected.orderCount === 1 ? "pedido" : "pedidos"} · ${formatMoney(selected.totalSpentCop)}`
              : selected.document
                ? `CC ${selected.document}`
                : (selected.email ?? selected.phone ?? undefined)
            : undefined
        }
        className={panelView === "history" ? "!max-w-2xl" : "!max-w-xl"}
        footer={
          selected ? (
            <CustomerSheetFooter
              view={panelView}
              whatsappHref={customerWhatsappHref(selected)}
              onOpenHistory={() => openHistory(selected)}
              onBackToProfile={() => setPanelView("profile")}
            />
          ) : null
        }
      >
        {selected && panelView === "profile" ? (
          <CustomerProfile customer={selected} />
        ) : null}
        {selected && panelView === "history" ? (
          <CustomerOrderHistory
            customer={selected}
            bucket={historyBucket}
            onBucketChange={setHistoryBucket}
            expandedOrderId={expandedOrderId}
            onToggleOrder={setExpandedOrderId}
          />
        ) : null}
      </OpsFormSheet>
    </div>
  );
}

function CustomerProfile({ customer }: { customer: CustomerRow }) {
  const segment = customerSegment(customer);
  const oldest = customer.orders[customer.orders.length - 1];
  const habitual = preferredPaymentLabel(customer.orders);
  const location = [customer.address, customer.city, customer.region]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <section className="flex items-start gap-3">
        <span
          className="inline-flex size-12 shrink-0 items-center justify-center rounded-full bg-[var(--ops-accent-subtle)] text-sm font-bold text-[var(--ops-accent)]"
          aria-hidden
        >
          {initials(customer.displayName)}
        </span>
        <div className="min-w-0">
          <p className="ops-display text-lg font-semibold">{customer.displayName}</p>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <Badge variant={segmentBadgeVariant(segment)}>
              {segmentLabel(segment)}
            </Badge>
            <Badge variant="secondary">
              {customer.hasAccount ? "Cuenta" : "Guest"}
            </Badge>
          </div>
          <p className="mt-2 text-xs text-[var(--ops-text-tertiary)]">
            Última compra {relativeAgo(customer.lastOrderAt)}
            {oldest && oldest.id !== customer.orders[0]?.id
              ? ` · Cliente desde ${formatOpsDateShort(oldest.createdAt)}`
              : null}
          </p>
        </div>
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
          <UserRound className="size-3" aria-hidden />
          Datos del cliente
        </h3>
        <ul className="divide-y divide-[var(--ops-border)] rounded-[var(--ops-radius-md)] border border-[var(--ops-border)]">
          <CopyRow
            label="Documento"
            value={customer.document}
            copyValue={customer.document}
          />
          <CopyRow
            label="Correo"
            value={customer.email}
            copyValue={customer.email}
            href={customer.email ? `mailto:${customer.email}` : undefined}
            icon={<Mail className="size-3.5" aria-hidden />}
          />
          <CopyRow
            label="Teléfono"
            value={customer.phone}
            copyValue={customer.phone}
            href={customer.phone ? `tel:${customer.phone}` : undefined}
            icon={<Phone className="size-3.5" aria-hidden />}
          />
          <li className="flex items-start gap-3 px-3 py-2.5">
            <MapPin
              className="mt-0.5 size-3.5 shrink-0 text-[var(--ops-accent)]"
              aria-hidden
            />
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
                Dirección
              </p>
              <p className="mt-0.5 text-sm text-[var(--ops-text-secondary)]">
                {location || "Sin dirección en checkout"}
              </p>
            </div>
          </li>
        </ul>
      </section>

      <section className="grid grid-cols-2 gap-2">
        <StatChip label="Pedidos" value={String(customer.orderCount)} />
        <StatChip label="Gastado" value={formatMoney(customer.totalSpentCop)} />
        <StatChip
          label="Ticket"
          value={formatMoney(customer.averageTicketCop)}
        />
        <StatChip label="Pago habitual" value={habitual ?? "·"} />
      </section>
    </div>
  );
}

function CustomerSheetFooter({
  view,
  whatsappHref,
  onOpenHistory,
  onBackToProfile,
}: {
  view: PanelView;
  whatsappHref: string | null;
  onOpenHistory: () => void;
  onBackToProfile: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {view === "profile" ? (
        <>
          {whatsappHref ? (
            <OpsActionButton variant="ghost" href={whatsappHref}>
              <MessageCircle className="size-3.5" aria-hidden />
              WhatsApp
            </OpsActionButton>
          ) : null}
          <OpsActionButton variant="primary" onClick={onOpenHistory}>
            <History className="size-3.5" aria-hidden />
            Historial de pedidos
          </OpsActionButton>
        </>
      ) : (
        <>
          <OpsActionButton variant="ghost" onClick={onBackToProfile}>
            Volver a la ficha
          </OpsActionButton>
          {whatsappHref ? (
            <OpsActionButton variant="ghost" href={whatsappHref}>
              <MessageCircle className="size-3.5" aria-hidden />
              WhatsApp
            </OpsActionButton>
          ) : null}
        </>
      )}
    </div>
  );
}

function CopyRow({
  label,
  value,
  copyValue,
  href,
  icon,
}: {
  label: string;
  value: string | null | undefined;
  copyValue?: string | null;
  href?: string;
  icon?: ReactNode;
}) {
  const display = value?.trim() || null;
  return (
    <li className="flex items-start justify-between gap-2 px-3 py-2.5">
      <div className="flex min-w-0 items-start gap-2.5">
        {icon ? (
          <span className="mt-0.5 text-[var(--ops-accent)]">{icon}</span>
        ) : (
          <span className="mt-0.5 ops-mono text-[10px] font-bold uppercase tracking-wide text-[var(--ops-accent)]">
            {label === "Documento" ? "CC" : ""}
          </span>
        )}
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
            {label}
          </p>
          {display && href ? (
            <a
              href={href}
              className="mt-0.5 block break-all text-sm hover:text-[var(--ops-accent)]"
            >
              {display}
            </a>
          ) : (
            <p className="mt-0.5 break-all text-sm">
              {display ?? (
                <span className="text-[var(--ops-text-tertiary)]">Sin dato</span>
              )}
            </p>
          )}
        </div>
      </div>
      {copyValue ? (
        <OpsActionButton
          variant="ghost"
          className="!px-2"
          title={`Copiar ${label.toLowerCase()}`}
          aria-label={`Copiar ${label.toLowerCase()}`}
          onClick={() => void copyText(copyValue, label)}
        >
          <Copy className="size-3.5" aria-hidden />
        </OpsActionButton>
      ) : null}
    </li>
  );
}

function CustomerOrderHistory({
  customer,
  bucket,
  onBucketChange,
  expandedOrderId,
  onToggleOrder,
}: {
  customer: CustomerRow;
  bucket: HistoryBucket;
  onBucketChange: (bucket: HistoryBucket) => void;
  expandedOrderId: string | null;
  onToggleOrder: (id: string | null) => void;
}) {
  const counts = useMemo(() => {
    let open = 0;
    let delivered = 0;
    let closed = 0;
    for (const order of customer.orders) {
      const b = orderHistoryBucket(order.status);
      if (b === "open") open += 1;
      else if (b === "delivered") delivered += 1;
      else closed += 1;
    }
    return { open, delivered, closed };
  }, [customer.orders]);

  const visible = useMemo(() => {
    if (bucket === "all") return customer.orders;
    return customer.orders.filter(
      (order) => orderHistoryBucket(order.status) === bucket
    );
  }, [customer.orders, bucket]);

  const groups = useMemo(() => groupOrdersByMonth(visible), [visible]);

  return (
    <div className="space-y-5">
      <p className="text-sm text-[var(--ops-text-secondary)]">
        {customer.displayName}
        {counts.delivered > 0 ? ` · ${counts.delivered} entregados` : null}
        {counts.open > 0 ? ` · ${counts.open} en curso` : null}
        {counts.closed > 0 ? ` · ${counts.closed} cerrados` : null}
      </p>

      <div className="flex flex-wrap gap-1.5">
        {(
          [
            { id: "all" as const, label: "Todos", count: customer.orders.length },
            { id: "open" as const, label: "En curso", count: counts.open },
            {
              id: "delivered" as const,
              label: "Entregados",
              count: counts.delivered,
            },
            { id: "closed" as const, label: "Cerrados", count: counts.closed },
          ] as const
        ).map((chip) => (
          <button
            key={chip.id}
            type="button"
            onClick={() => onBucketChange(chip.id)}
            className={cn(
              "rounded-full border px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide transition-colors",
              bucket === chip.id
                ? "border-[var(--ops-accent)]/50 bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
                : "border-[var(--ops-border)] text-[var(--ops-text-secondary)] hover:border-[var(--ops-border-hover)]"
            )}
          >
            {chip.label} {chip.count}
          </button>
        ))}
      </div>

      {groups.length === 0 ? (
        <p className="text-sm text-[var(--ops-text-tertiary)]">
          No hay pedidos en este filtro.
        </p>
      ) : (
        <div className="space-y-5">
          {groups.map((group) => (
            <section key={group.key} className="space-y-2">
              <h3 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
                {group.label}
              </h3>
              <ul className="space-y-2">
                {group.orders.map((order) => (
                  <OrderHistoryCard
                    key={order.id}
                    order={order}
                    phone={customer.phone}
                    expanded={expandedOrderId === order.id}
                    onToggle={() =>
                      onToggleOrder(
                        expandedOrderId === order.id ? null : order.id
                      )
                    }
                  />
                ))}
              </ul>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}

function StatChip({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--ops-bg)] px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wide text-[var(--ops-text-tertiary)]">
        {label}
      </p>
      <p className="ops-mono mt-0.5 truncate text-sm font-medium">{value}</p>
    </div>
  );
}

function OrderHistoryCard({
  order,
  phone,
  expanded,
  onToggle,
}: {
  order: CustomerOrderRow;
  phone: string | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const wa = orderWhatsappHref(phone, order.reference);
  return (
    <motion.li
      layout
      className={cn(
        "overflow-hidden rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--ops-bg)]/60 transition-colors",
        expanded && "border-[var(--ops-accent)]/35"
      )}
    >
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-start justify-between gap-3 px-3 py-3 text-left transition-colors hover:bg-[var(--ops-row-hover)]"
      >
        <div className="min-w-0">
          <p className="ops-mono text-xs font-medium text-[var(--ops-accent)]">
            {order.reference}
          </p>
          <p className="mt-0.5 text-xs text-[var(--ops-text-tertiary)]">
            {formatOpsDateTime(order.createdAt)}
            {order.itemCount > 0 ? ` · ${order.itemCount} uds` : null}
            {` · ${order.payment.methodLabel}`}
          </p>
        </div>
        <div className="shrink-0 text-right">
          <p className="ops-mono text-sm font-medium">
            {formatMoney(order.subtotalCop)}
          </p>
          <div className="mt-1 flex items-center justify-end gap-1.5">
            {order.feedbackScore != null ? (
              <span className="inline-flex items-center gap-0.5 text-[10px] text-[var(--ops-warning)]">
                <Star className="size-2.5 fill-current" aria-hidden />
                {order.feedbackScore}
              </span>
            ) : null}
            <Badge
              variant={orderStatusBadgeVariant(order.status, {
                method: order.payment.method,
                providerStatus: order.payment.providerStatus,
                proofUrl: order.payment.proofUrl,
                approvedAt: order.payment.approvedAt,
              })}
            >
              {
                getOrderPresentation(order.status, {
                  method: order.payment.method,
                  providerStatus: order.payment.providerStatus,
                  proofUrl: order.payment.proofUrl,
                  approvedAt: order.payment.approvedAt,
                }).primaryLabel
              }
            </Badge>
          </div>
        </div>
      </button>

      {expanded ? (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          transition={{ duration: durations.fast, ease: easeOut }}
          className="space-y-3 border-t border-[var(--ops-border)] px-3 py-3"
        >
          <OrderPaymentBlock payment={order.payment} />
          <OrderLineItems items={order.items} compact />
          <dl className="grid grid-cols-2 gap-2 border-t border-[var(--ops-border)] pt-3 text-xs">
            <div>
              <dt className="text-[var(--ops-text-tertiary)]">
                {order.payment.method === "cod" ? "Marcado pagado" : "Pagado"}
              </dt>
              <dd className="mt-0.5">
                {order.paidAt ? formatOpsDateShort(order.paidAt) : "·"}
              </dd>
            </div>
            <div>
              <dt className="text-[var(--ops-text-tertiary)]">Entregado</dt>
              <dd className="mt-0.5">
                {order.deliveredAt ? formatOpsDateShort(order.deliveredAt) : "·"}
              </dd>
            </div>
          </dl>
          {order.payment.method === "cod" ? (
            <p className="text-[10px] leading-relaxed text-[var(--ops-text-tertiary)]">
              Contraentrega: la fecha de “pagado” no implica cobro Wompi.
            </p>
          ) : null}
          <div className="flex flex-wrap gap-2">
            <OpsActionButton
              variant="ghost"
              href={`/dashboard/orders?q=${encodeURIComponent(order.reference)}`}
            >
              Ver en Pedidos
            </OpsActionButton>
            {wa ? (
              <OpsActionButton variant="ghost" href={wa}>
                <MessageCircle className="size-3.5" aria-hidden />
                WhatsApp
              </OpsActionButton>
            ) : null}
          </div>
        </motion.div>
      ) : null}
    </motion.li>
  );
}
