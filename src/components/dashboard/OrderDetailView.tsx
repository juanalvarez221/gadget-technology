"use client";

import {
  Banknote,
  CreditCard,
  FileImage,
  History,
  Landmark,
  Mail,
  MapPin,
  Package,
  Phone,
  Receipt,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { formatMoney } from "@/lib/formatMoney";
import { cn } from "@/lib/cn";
import type {
  OrderLineItem,
  OrderPaymentInfo,
  OrderRow,
  OrderStatusHistoryEntry,
} from "@/lib/dashboard/queries.server";
import { getOrderStatusAdminLabel } from "@/modules/commerce/orderLifecycle";
import {
  getOrderPresentation,
  orderStatusBadgeVariant,
  type OrderPaymentSlice,
} from "@/modules/commerce/orderDisplay";

export { orderStatusBadgeVariant };

export function formatOpsDateTime(value: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(new Date(value));
}

export function formatOpsDateShort(value: string): string {
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
  }).format(new Date(value));
}

function paymentSlice(payment: OrderPaymentInfo): OrderPaymentSlice {
  return {
    method: payment.method,
    providerStatus: payment.providerStatus,
    proofUrl: payment.proofUrl,
    approvedAt: payment.approvedAt,
  };
}

function paymentStatusLabel(status: string | null): string | null {
  if (!status) return null;
  const map: Record<string, string> = {
    pending: "Pendiente",
    approved: "Aprobado",
    declined: "Rechazado",
    voided: "Anulado",
    error: "Error",
  };
  return map[status] ?? status;
}

function paymentMoneyNote(payment: OrderPaymentInfo): {
  tone: "success" | "warning" | "neutral";
  title: string;
  detail: string;
} {
  if (payment.method === "cod") {
    return {
      tone: "warning",
      title: "Contraentrega",
      detail:
        "No hay cobro online. El dinero se recibe al entregar el pedido.",
    };
  }
  if (payment.method === "manual") {
    if (payment.providerStatus === "approved") {
      return {
        tone: "success",
        title: "Transferencia verificada",
        detail: payment.verifiedBy
          ? `Validada por ${payment.verifiedBy} contra el extracto bancario.`
          : "Un admin confirmó que el dinero entró.",
      };
    }
    if (!payment.proofUrl && payment.proofRejectedAt) {
      return {
        tone: "warning",
        title: "Comprobante rechazado",
        detail: payment.proofRejectionReason
          ? `Motivo enviado al cliente: ${payment.proofRejectionReason}. Esperando uno nuevo.`
          : "Esperando un comprobante nuevo del cliente.",
      };
    }
    if (payment.proofUrl) {
      return {
        tone: "warning",
        title: "Comprobante en revisión",
        detail: "El cliente adjuntó soporte. Pendiente de verificación.",
      };
    }
    return {
      tone: "warning",
      title: "Esperando comprobante",
      detail: "El cliente aún no adjuntó el comprobante de transferencia.",
    };
  }
  if (payment.method === "wompi") {
    if (payment.providerStatus === "approved") {
      return {
        tone: "success",
        title: "Pagado en Wompi",
        detail: payment.providerTransactionId
          ? `Transacción ${payment.providerTransactionId}`
          : "Webhook Wompi con estado APPROVED.",
      };
    }
    if (payment.providerStatus === "pending" || !payment.providerStatus) {
      return {
        tone: "warning",
        title: "Wompi: pago pendiente",
        detail: "Aún no hay aprobación del proveedor de pagos.",
      };
    }
    return {
      tone: "warning",
      title: `Wompi · ${paymentStatusLabel(payment.providerStatus)}`,
      detail: "El pago no está aprobado.",
    };
  }
  return {
    tone: "neutral",
    title: "Medio de pago sin especificar",
    detail: "Revisá el historial o el snapshot del checkout.",
  };
}

/** Convierte `/payment-proofs/x.jpg` → ruta admin autenticada. */
export function adminProofUrl(proofUrl: string | null): string | null {
  if (!proofUrl) return null;
  const match = /\/payment-proofs\/([^/?#]+)$/i.exec(proofUrl);
  if (!match?.[1]) return proofUrl;
  return `/api/admin/payment-proofs/${encodeURIComponent(match[1])}`;
}

export function OrderLineItems({
  items,
  compact = false,
}: {
  items: readonly OrderLineItem[];
  compact?: boolean;
}) {
  if (items.length === 0) {
    return (
      <p className="text-xs text-[var(--ops-text-tertiary)]">
        Sin ítems registrados.
      </p>
    );
  }

  return (
    <ul className={cn("space-y-2.5", compact && "space-y-2")}>
      {items.map((item) => (
        <li
          key={`${item.slug}-${item.sku ?? ""}-${item.unitPriceCop}`}
          className="flex gap-3 rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)]/50 p-2.5"
        >
          <div
            className={cn(
              "shrink-0 overflow-hidden rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)]",
              compact ? "size-12" : "size-16"
            )}
          >
            {item.imageUrl ? (
              // eslint-disable-next-line @next/next/no-img-element -- admin URLs may be relative or absolute
              <img
                src={item.imageUrl}
                alt=""
                loading="lazy"
                decoding="async"
                className="size-full object-contain p-1"
              />
            ) : (
              <div className="flex size-full items-center justify-center text-[var(--ops-text-tertiary)]">
                <Package className="size-4" aria-hidden />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 text-sm font-medium leading-snug">
              {item.name}
            </p>
            <p className="ops-mono mt-0.5 text-[10px] text-[var(--ops-text-tertiary)]">
              {item.slug}
              {item.sku ? ` · SKU ${item.sku}` : ""}
            </p>
            <p className="ops-mono mt-1.5 text-xs text-[var(--ops-text-secondary)]">
              {item.quantity} × {formatMoney(item.unitPriceCop)}
              <span className="ml-2 font-medium text-[var(--ops-text-primary)]">
                {formatMoney(item.quantity * item.unitPriceCop)}
              </span>
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}

export function OrderPaymentBlock({ payment }: { payment: OrderPaymentInfo }) {
  const note = paymentMoneyNote(payment);
  const Icon =
    payment.method === "cod"
      ? Banknote
      : payment.method === "manual"
        ? Landmark
        : CreditCard;
  const proofHref = adminProofUrl(payment.proofUrl);

  return (
    <div
      className={cn(
        "rounded-[var(--ops-radius-md)] border px-3.5 py-3",
        note.tone === "success" &&
          "border-[var(--ops-success)]/35 bg-[var(--ops-success-subtle)]",
        note.tone === "warning" &&
          "border-[var(--ops-warning)]/35 bg-[var(--ops-warning-subtle)]",
        note.tone === "neutral" &&
          "border-[var(--ops-border)] bg-[var(--gt-bg)]/60"
      )}
    >
      <div className="flex items-start gap-2.5">
        <Icon
          className={cn(
            "mt-0.5 size-4 shrink-0",
            note.tone === "success" && "text-[var(--ops-success)]",
            note.tone === "warning" && "text-[var(--ops-warning)]",
            note.tone === "neutral" && "text-[var(--ops-text-tertiary)]"
          )}
          aria-hidden
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold">{note.title}</p>
          <p className="mt-0.5 text-xs leading-relaxed text-[var(--ops-text-secondary)]">
            {note.detail}
          </p>
          <dl className="mt-2.5 grid grid-cols-2 gap-2 text-xs">
            <div>
              <dt className="text-[var(--ops-text-tertiary)]">Método</dt>
              <dd className="mt-0.5 font-medium">{payment.methodLabel}</dd>
            </div>
            <div>
              <dt className="text-[var(--ops-text-tertiary)]">Estado pago</dt>
              <dd className="mt-0.5 font-medium">
                {paymentStatusLabel(payment.providerStatus) ??
                  (payment.method === "cod" ? "N/A (COD)" : "—")}
              </dd>
            </div>
            {payment.provider ? (
              <div>
                <dt className="text-[var(--ops-text-tertiary)]">Proveedor</dt>
                <dd className="ops-mono mt-0.5">{payment.provider}</dd>
              </div>
            ) : null}
            {payment.amountCop != null ? (
              <div>
                <dt className="text-[var(--ops-text-tertiary)]">Monto</dt>
                <dd className="ops-mono mt-0.5">
                  {formatMoney(payment.amountCop)}
                </dd>
              </div>
            ) : null}
            {payment.providerTransactionId ? (
              <div className="col-span-2">
                <dt className="text-[var(--ops-text-tertiary)]">
                  ID transacción
                </dt>
                <dd className="ops-mono mt-0.5 break-all">
                  {payment.providerTransactionId}
                </dd>
              </div>
            ) : null}
            {payment.approvedAt ? (
              <div>
                <dt className="text-[var(--ops-text-tertiary)]">Aprobado</dt>
                <dd className="mt-0.5">
                  {formatOpsDateTime(payment.approvedAt)}
                </dd>
              </div>
            ) : null}
            {payment.proofUploadedAt ? (
              <div>
                <dt className="text-[var(--ops-text-tertiary)]">Comprobante</dt>
                <dd className="mt-0.5">
                  {formatOpsDateTime(payment.proofUploadedAt)}
                </dd>
              </div>
            ) : null}
            {payment.method === "manual" && payment.proofAttempts > 0 ? (
              <div>
                <dt className="text-[var(--ops-text-tertiary)]">Intentos</dt>
                <dd className="mt-0.5">{payment.proofAttempts} de 5</dd>
              </div>
            ) : null}
            {payment.bankReference ? (
              <div className="col-span-2">
                <dt className="text-[var(--ops-text-tertiary)]">
                  Transacción bancaria
                </dt>
                <dd className="ops-mono mt-0.5 break-all">
                  {payment.bankReference}
                  {payment.verifiedAmountCop != null
                    ? ` · ${formatMoney(payment.verifiedAmountCop)}`
                    : ""}
                </dd>
              </div>
            ) : null}
          </dl>

          {payment.proofDuplicateOf.length > 0 ? (
            <p
              role="alert"
              className="mt-2.5 rounded-[var(--ops-radius-sm)] border border-[var(--ops-danger,#ef4444)]/50 bg-[var(--ops-danger,#ef4444)]/10 px-2.5 py-1.5 text-xs font-medium"
            >
              Mismo archivo subido en {payment.proofDuplicateOf.join(", ")}.
            </p>
          ) : null}

          {proofHref ? (
            <a
              href={proofHref}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-1.5 rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-2.5 py-1.5 text-xs font-medium text-[var(--ops-accent)] hover:border-[var(--ops-accent)]/40"
            >
              <FileImage className="size-3.5" aria-hidden />
              Ver comprobante
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

function OrderStatusTimeline({
  entries,
}: {
  entries: readonly OrderStatusHistoryEntry[];
}) {
  if (entries.length === 0) {
    return (
      <p className="text-xs text-[var(--ops-text-tertiary)]">
        Sin historial de estados todavía.
      </p>
    );
  }

  return (
    <ol className="space-y-0 border-l border-[var(--ops-border)] pl-4">
      {[...entries].reverse().map((entry, index) => (
        <li key={`${entry.createdAt}-${entry.toStatus}-${index}`} className="relative pb-4 last:pb-0">
          <span
            className="absolute -left-[1.3rem] top-1 size-2 rounded-full bg-[var(--ops-accent)]"
            aria-hidden
          />
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant={orderStatusBadgeVariant(entry.toStatus)}>
              {getOrderStatusAdminLabel(entry.toStatus)}
            </Badge>
            {entry.fromStatus ? (
              <span className="text-[10px] text-[var(--ops-text-tertiary)]">
                desde {getOrderStatusAdminLabel(entry.fromStatus)}
              </span>
            ) : null}
          </div>
          <p className="mt-1 text-xs text-[var(--ops-text-secondary)]">
            {formatOpsDateTime(entry.createdAt)}
            {entry.actor ? ` · ${entry.actor}` : null}
          </p>
          {entry.reason ? (
            <p className="mt-0.5 text-[10px] text-[var(--ops-text-tertiary)]">
              {entry.reason}
            </p>
          ) : null}
        </li>
      ))}
    </ol>
  );
}

/** Detalle completo de un pedido (sheet Pedidos / historial Clientes). */
export function OrderDetailView({
  order,
  showCustomer = true,
}: {
  order: OrderRow;
  showCustomer?: boolean;
}) {
  const fullAddress = [order.address, order.address2]
    .filter(Boolean)
    .join(", ");

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="ops-mono text-xs text-[var(--ops-accent)]">
            {order.reference}
          </p>
          <p className="ops-mono mt-1 text-[10px] text-[var(--ops-text-tertiary)]">
            ID {order.id}
          </p>
          <p className="mt-1 text-xs text-[var(--ops-text-tertiary)]">
            {formatOpsDateTime(order.createdAt)}
          </p>
        </div>
        <div className="text-right">
          {(() => {
            const view = getOrderPresentation(
              order.status,
              paymentSlice(order.payment)
            );
            return (
              <>
                <Badge variant={view.badgeVariant}>{view.primaryLabel}</Badge>
                <p className="mt-1.5 max-w-[16rem] text-[10px] leading-snug text-[var(--ops-text-tertiary)]">
                  {view.detailLabel}
                </p>
              </>
            );
          })()}
          <p className="ops-mono mt-2 text-lg font-semibold">
            {formatMoney(order.subtotalCop)}
          </p>
          {order.couponCode ? (
            <p className="mt-1 text-[11px] text-[var(--ops-text-secondary)]">
              Cupón {order.couponCode}
              {order.discountCop > 0
                ? ` · −${formatMoney(order.discountCop)} en productos`
                : ""}
              {order.freeShipping ? " · envío gratis" : ""}
            </p>
          ) : null}
          {order.shippingZone ? (
            <p className="mt-0.5 text-[11px] text-[var(--ops-text-secondary)]">
              Envío{" "}
              {order.shippingZone === "valle_aburra"
                ? "Valle de Aburrá"
                : "nacional"}
              {": "}
              {order.shippingCop > 0 ? formatMoney(order.shippingCop) : "gratis"}
            </p>
          ) : null}
          <p className="mt-0.5 text-[10px] text-[var(--ops-text-tertiary)]">
            {order.itemCount} unidades
          </p>
        </div>
      </section>

      <OrderPaymentBlock payment={order.payment} />

      {showCustomer ? (
        <section className="space-y-3">
          <h3 className="text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
            Cliente y envío
          </h3>
          <div className="rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--gt-bg)]/40 px-3.5 py-3">
            <p className="font-medium">{order.customerName}</p>
            <ul className="mt-2.5 space-y-2 text-sm text-[var(--ops-text-secondary)]">
              {order.customerDocument ? (
                <li className="flex gap-2">
                  <Receipt
                    className="mt-0.5 size-3.5 shrink-0 text-[var(--ops-accent)]"
                    aria-hidden
                  />
                  <span className="ops-mono">CC {order.customerDocument}</span>
                </li>
              ) : null}
              {order.customerEmail ? (
                <li className="flex gap-2">
                  <Mail
                    className="mt-0.5 size-3.5 shrink-0 text-[var(--ops-accent)]"
                    aria-hidden
                  />
                  <a
                    href={`mailto:${order.customerEmail}`}
                    className="break-all hover:text-[var(--ops-accent)]"
                  >
                    {order.customerEmail}
                  </a>
                </li>
              ) : null}
              {order.customerPhone ? (
                <li className="flex gap-2">
                  <Phone
                    className="mt-0.5 size-3.5 shrink-0 text-[var(--ops-accent)]"
                    aria-hidden
                  />
                  <a
                    href={`tel:${order.customerPhone}`}
                    className="hover:text-[var(--ops-accent)]"
                  >
                    {order.customerPhone}
                  </a>
                </li>
              ) : null}
              {fullAddress || order.city || order.region ? (
                <li className="flex gap-2">
                  <MapPin
                    className="mt-0.5 size-3.5 shrink-0 text-[var(--ops-accent)]"
                    aria-hidden
                  />
                  <span>
                    {[fullAddress, order.city, order.region]
                      .filter(Boolean)
                      .join(" · ")}
                  </span>
                </li>
              ) : null}
              {order.notes ? (
                <li className="rounded border border-[var(--ops-border)] bg-[var(--gt-bg)] px-2.5 py-2 text-xs">
                  <span className="text-[var(--ops-text-tertiary)]">Notas: </span>
                  {order.notes}
                </li>
              ) : null}
            </ul>
          </div>
        </section>
      ) : null}

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
          <Package className="size-3" aria-hidden />
          Productos ({order.itemCount} uds)
        </h3>
        <OrderLineItems items={order.items} />
      </section>

      <section>
        <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
          Fechas del ciclo
        </h3>
        <dl className="grid grid-cols-2 gap-2 text-xs sm:grid-cols-3">
          <DateChip label="Creado" value={order.createdAt} />
          <DateChip
            label={
              getOrderPresentation(order.status, paymentSlice(order.payment))
                .paidAtLabel
            }
            value={order.paidAt}
          />
          <DateChip label="Confirmado" value={order.confirmedAt} />
          <DateChip label="Preparando" value={order.preparingAt} />
          <DateChip label="Enviado" value={order.shippedAt} />
          <DateChip label="Entregado" value={order.deliveredAt} />
          <DateChip label="Cancelado" value={order.cancelledAt} />
          <DateChip label="Reembolsado" value={order.refundedAt} />
        </dl>
        {order.payment.method === "cod" && order.paidAt ? (
          <p className="mt-2 text-[10px] leading-relaxed text-[var(--ops-text-tertiary)]">
            * En contraentrega, “aceptado” se marca al crear el pedido. El
            dinero se cobra al entregar, no por Wompi.
          </p>
        ) : null}
      </section>

      <section className="space-y-3">
        <h3 className="flex items-center gap-2 text-[10px] font-semibold uppercase tracking-[0.1em] text-[var(--ops-text-tertiary)]">
          <History className="size-3" aria-hidden />
          Historial de estados
        </h3>
        <OrderStatusTimeline entries={order.statusHistory ?? []} />
      </section>
    </div>
  );
}

function DateChip({
  label,
  value,
}: {
  label: string;
  value: string | null;
}) {
  return (
    <div className="rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-2.5 py-2">
      <dt className="text-[var(--ops-text-tertiary)]">{label}</dt>
      <dd className="mt-0.5 font-medium">
        {value ? formatOpsDateShort(value) : "—"}
      </dd>
    </div>
  );
}
