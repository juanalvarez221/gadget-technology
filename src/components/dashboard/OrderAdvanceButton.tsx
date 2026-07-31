"use client";

import { useState, useTransition } from "react";
import { advanceOrderStatusAction } from "@/modules/admin/orders/orderStatusActions.server";
import {
  nextFulfillmentStatus,
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";

export function OrderAdvanceButton({
  orderId,
  status,
}: {
  orderId: string;
  status: string;
}) {
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const next =
    normalizeOrderStatus(status) === "pending_payment"
      ? "confirmed"
      : nextFulfillmentStatus(status);

  if (!next) return null;

  const labels: Record<string, string> = {
    confirmed: "Confirmar pedido",
    preparing: "Marcar preparando",
    shipped: "Marcar en camino",
    delivered: "Marcar entregado",
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        disabled={pending}
        className="rounded-md border border-border px-2.5 py-1 text-xs font-medium text-foreground transition hover:border-gadget hover:text-gadget disabled:opacity-50"
        onClick={() => {
          setError(null);
          startTransition(async () => {
            const result = await advanceOrderStatusAction({ orderId });
            if (!result.ok) setError(result.error);
          });
        }}
      >
        {pending ? "…" : labels[next] ?? "Avanzar"}
      </button>
      {error ? <span className="text-[11px] text-destructive">{error}</span> : null}
    </div>
  );
}
