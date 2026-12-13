"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import {
  OpsActionButton,
  OpsDataTable,
  OpsPanel,
  type OpsColumn,
} from "@/components/dashboard/ops";
import type { SupplierNeedRow } from "@/modules/inventory/SupplierNeeds.server";
import { INITIAL_SUPPLIER_NEED_ACTION_STATE } from "@/modules/inventory/supplierNeedActionState";
import {
  markSupplierOrderedAction,
  markSupplierReceivedAction,
} from "@/modules/inventory/supplierNeedActions.server";

function formatAge(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const mins = Math.max(0, Math.floor(ms / 60_000));
  if (mins < 60) return `${mins} min`;
  const hours = Math.floor(mins / 60);
  if (hours < 48) return `${hours} h`;
  return `${Math.floor(hours / 24)} d`;
}

interface SupplierNeedsQueueProps {
  rows: readonly SupplierNeedRow[];
  canWrite: boolean;
}

export function SupplierNeedsQueue({ rows, canWrite }: SupplierNeedsQueueProps) {
  const [orderedState, orderedAction, orderedPending] = useActionState(
    markSupplierOrderedAction,
    INITIAL_SUPPLIER_NEED_ACTION_STATE
  );
  const [receivedState, receivedAction, receivedPending] = useActionState(
    markSupplierReceivedAction,
    INITIAL_SUPPLIER_NEED_ACTION_STATE
  );
  const toasted = useRef<string | null>(null);

  useEffect(() => {
    const states = [orderedState, receivedState];
    for (const state of states) {
      if (state.status === "idle") continue;
      const key = `${state.status}:${state.message ?? ""}`;
      if (toasted.current === key) continue;
      toasted.current = key;
      if (state.status === "success") toast.success(state.message);
      else if (state.status === "error" && state.message) toast.error(state.message);
    }
  }, [orderedState, receivedState]);

  const columns: OpsColumn<SupplierNeedRow>[] = [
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
      header: "Pedir",
      align: "right",
      className: "ops-mono",
      render: (row) => row.quantity,
    },
    {
      key: "status",
      header: "Estado",
      render: (row) => (row.status === "ordered" ? "Pedido al proveedor" : "Pendiente"),
    },
    {
      key: "age",
      header: "Antigüedad",
      render: (row) => (
        <span className="text-[var(--ops-danger)]">{formatAge(row.createdAt)}</span>
      ),
    },
  ];

  const pending = orderedPending || receivedPending;

  return (
    <OpsPanel
      title="Pedir al proveedor"
      description={
        rows.length === 0
          ? "Cuando un pedido web no cubra bodega, la falta aparece acá. El cliente ya compró."
          : `${rows.length} línea(s) vendidas en la web que no salen de bodega. El cliente no ve este aviso.`
      }
    >
      <OpsDataTable
        columns={columns}
        data={[...rows]}
        getRowId={(row) => row.id}
        emptyState={{
          title: "Nada que pedir",
          description: "Los pedidos que salen 100% de bodega no generan aviso.",
        }}
        rowActions={
          canWrite
            ? (row) => (
                <div className="flex flex-wrap gap-2">
                  {row.status === "open" ? (
                    <form action={orderedAction}>
                      <input type="hidden" name="needId" value={row.id} />
                      <OpsActionButton type="submit" disabled={pending}>
                        Ya lo pedí
                      </OpsActionButton>
                    </form>
                  ) : null}
                  <form action={receivedAction}>
                    <input type="hidden" name="needId" value={row.id} />
                    <OpsActionButton
                      type="submit"
                      variant="primary"
                      disabled={pending}
                    >
                      Llegó
                    </OpsActionButton>
                  </form>
                </div>
              )
            : undefined
        }
      />
    </OpsPanel>
  );
}
