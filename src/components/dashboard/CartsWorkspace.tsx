"use client";

import { useMemo } from "react";
import { MessageCircle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import {
  OpsMetricCard,
  OpsPanel,
  OpsTanStackTable,
  type OpsTanStackColumnDef,
} from "@/components/dashboard/ops";
import { formatMoney } from "@/lib/formatMoney";
import type { AbandonedCartSummary } from "@/modules/commerce/CartSnapshot.server";

function stepLabel(step: string | null): string {
  switch (step) {
    case "contact":
      return "Contacto";
    case "delivery":
      return "Entrega";
    case "payment":
      return "Pago";
    case "cart":
      return "Carrito";
    default:
      return "—";
  }
}

function whenLabel(iso: string): string {
  try {
    return new Date(iso).toLocaleString("es-CO", {
      dateStyle: "short",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

/** Digits-only E.164-ish for wa.me (Colombia default if 10 digits local). */
function phoneToWa(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length < 8) return null;
  if (digits.length === 10 && digits.startsWith("3")) return `57${digits}`;
  return digits;
}

function recoveryMessage(cart: AbandonedCartSummary): string {
  const name = cart.customerName?.split(" ")[0] ?? "";
  const lines = cart.lines
    .slice(0, 5)
    .map((l) => `• ${l.qty}× ${l.slug}`)
    .join("\n");
  const total =
    cart.estimatedSubtotalCop != null
      ? formatMoney(cart.estimatedSubtotalCop)
      : null;
  return [
    name ? `Hola ${name},` : "Hola,",
    "Vi que dejaste un carrito en Gadget Technology. ¿Te ayudo a cerrarlo?",
    lines ? `\n${lines}` : "",
    total ? `\nEstimado: ${total}` : "",
    "\nSi querés, coordinamos entrega o resolvemos dudas del equipo.",
  ]
    .filter(Boolean)
    .join("\n");
}

interface CartsWorkspaceProps {
  carts: readonly AbandonedCartSummary[];
  stats: {
    abandoned: number;
    withContact: number;
    estimatedValueCop: number;
  };
}

export function CartsWorkspace({ carts, stats }: CartsWorkspaceProps) {
  const columns = useMemo<OpsTanStackColumnDef<AbandonedCartSummary>[]>(
    () => [
      {
        id: "activity",
        header: "Actividad",
        cell: ({ row }) => (
          <div>
            <p className="font-medium">{whenLabel(row.original.lastActivityAt)}</p>
            <p className="mt-0.5 text-xs text-[var(--ops-text-tertiary)]">
              {row.original.status === "abandoned" ? "Abandonado" : "Activo"}
            </p>
          </div>
        ),
      },
      {
        id: "step",
        header: "Paso",
        cell: ({ row }) => (
          <Badge variant="secondary">{stepLabel(row.original.checkoutStep)}</Badge>
        ),
      },
      {
        id: "items",
        header: "Ítems",
        cell: ({ row }) => (
          <div>
            <p className="ops-mono font-medium">{row.original.itemCount}</p>
            <div className="mt-1 max-w-[220px] space-y-0.5 text-xs text-[var(--ops-text-tertiary)]">
              {row.original.lines.slice(0, 3).map((l) => (
                <div key={l.slug} className="truncate">
                  {l.qty}× {l.slug}
                </div>
              ))}
              {row.original.lines.length > 3 ? (
                <div>+{row.original.lines.length - 3} más</div>
              ) : null}
            </div>
          </div>
        ),
      },
      {
        id: "estimate",
        header: "Estimado",
        cell: ({ row }) => (
          <span className="ops-mono font-medium">
            {row.original.estimatedSubtotalCop != null
              ? formatMoney(row.original.estimatedSubtotalCop)
              : "—"}
          </span>
        ),
      },
      {
        id: "contact",
        header: "Contacto",
        cell: ({ row }) => {
          const cart = row.original;
          return (
            <div className="text-xs">
              {cart.customerName ? (
                <p className="font-medium text-[var(--ops-text-primary)]">
                  {cart.customerName}
                </p>
              ) : null}
              {cart.email ? <p>{cart.email}</p> : null}
              {cart.phone ? <p>{cart.phone}</p> : null}
              {!cart.email && !cart.phone ? (
                <span className="text-[var(--ops-text-tertiary)]">
                  Sin contacto
                </span>
              ) : null}
            </div>
          );
        },
      },
    ],
    []
  );

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
        <OpsMetricCard
          label="Abandonados"
          value={stats.abandoned.toLocaleString("es-CO")}
          hint="Carritos que no llegaron a pagar."
        />
        <OpsMetricCard
          label="Con contacto"
          value={stats.withContact.toLocaleString("es-CO")}
          hint="Tienen teléfono o email para retomar la venta."
        />
        <OpsMetricCard
          label="Valor estimado"
          value={formatMoney(stats.estimatedValueCop)}
          hint="Si se cerraran al valor actual del carrito."
        />
      </div>

      <OpsPanel
        title="Cola de recuperación"
        description="Carritos con ítems que no cerraron checkout. WhatsApp cuando hay teléfono."
      >
        <OpsTanStackTable
          columns={columns}
          data={[...carts]}
          getRowId={(row) => row.id}
          searchable
          searchPlaceholder="Buscar nombre, email, teléfono o slug…"
          emptyState={{
            title: "Sin carritos abandonados",
            description: "Cuando alguien deje el checkout a medias, aparece acá.",
          }}
          rowActions={(row) => {
            const e164 = row.phone ? phoneToWa(row.phone) : null;
            const wa = e164
              ? `https://wa.me/${e164}?text=${encodeURIComponent(recoveryMessage(row))}`
              : null;
            if (!wa) {
              return (
                <span className="text-xs text-[var(--ops-text-tertiary)]">—</span>
              );
            }
            return (
              <a
                href={wa}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ops-accent)] hover:underline"
                onClick={(e) => e.stopPropagation()}
              >
                <MessageCircle className="size-3.5" aria-hidden />
                WhatsApp
              </a>
            );
          }}
        />
      </OpsPanel>
    </div>
  );
}
