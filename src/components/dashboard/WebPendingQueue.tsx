"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  OpsActionButton,
  OpsDataTable,
  OpsPanel,
  type OpsColumn,
} from "@/components/dashboard/ops";
import type { WebPendingRow } from "@/modules/inventory/WebPending.server";
import { INITIAL_WEB_PENDING_ACTION_STATE } from "@/modules/inventory/webPendingActionState";
import { matchWebPendingAction } from "@/modules/inventory/webPendingActions.server";

function formatAge(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(ms / 60_000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

interface WebPendingQueueProps {
  rows: readonly WebPendingRow[];
  canWrite: boolean;
}

export function WebPendingQueue({ rows, canWrite }: WebPendingQueueProps) {
  const [state, action, pending] = useActionState(
    matchWebPendingAction,
    INITIAL_WEB_PENDING_ACTION_STATE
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

  const columns: OpsColumn<WebPendingRow>[] = [
    {
      key: "ref",
      header: "Pedido",
      className: "ops-mono text-xs",
      render: (row) => row.orderReference ?? "—",
    },
    {
      key: "product",
      header: "Producto",
      render: (row) => (
        <div>
          <p className="font-medium">{row.productName}</p>
          <p className="ops-mono text-[11px] text-[var(--ops-text-tertiary)]">
            {row.productSku ?? row.productSlug}
          </p>
        </div>
      ),
    },
    {
      key: "qty",
      header: "Uds",
      align: "right",
      className: "ops-mono",
      render: (row) => row.quantity,
    },
    {
      key: "age",
      header: "Antigüedad",
      render: (row) => (
        <span className="text-[var(--ops-danger)]">{formatAge(row.createdAt)}</span>
      ),
    },
  ];

  return (
    <OpsPanel
      title="Registrar en Eleventa"
      description={
        rows.length === 0
          ? "Sin ventas web pendientes."
          : `${rows.length} venta(s) web aún no anotadas en caja. La web ya las restó del vendible.`
      }
    >
      <OpsDataTable
        columns={columns}
        data={[...rows]}
        getRowId={(row) => row.id}
        emptyState={{
          title: "Cola vacía",
          description: "Cuando vendan por la web, aparecen acá hasta anotarlas en Eleventa.",
        }}
        rowActions={
          canWrite
            ? (row) => (
                <form action={action}>
                  <input type="hidden" name="pendingId" value={row.id} />
                  <OpsActionButton
                    type="submit"
                    variant="primary"
                    disabled={pending}
                  >
                    Ya en Eleventa
                  </OpsActionButton>
                </form>
              )
            : undefined
        }
      />
    </OpsPanel>
  );
}
