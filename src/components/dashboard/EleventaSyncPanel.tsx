"use client";

import { useActionState, useEffect, useRef } from "react";
import { toast } from "sonner";
import { OpsActionButton, OpsPanel } from "@/components/dashboard/ops";
import { INITIAL_ELEVENTA_SYNC_STATE } from "@/modules/inventory/eleventaSyncActionState";
import { syncEleventaCsvAction } from "@/modules/inventory/eleventaSyncActions.server";

export function EleventaSyncPanel() {
  const [state, action, pending] = useActionState(
    syncEleventaCsvAction,
    INITIAL_ELEVENTA_SYNC_STATE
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

  return (
    <OpsPanel
      title="Sync Eleventa"
      description="Exportá catálogo (código, nombre, stock, precio) y subilo. SKUs nuevos → borrador; stock actualiza Eleventa mirror y cierra pendientes."
    >
      <form action={action} className="space-y-3">
        <input
          type="file"
          name="file"
          accept=".csv,.tsv,text/csv,text/tab-separated-values"
          className="block w-full text-sm text-[var(--ops-text-secondary)] file:mr-3 file:rounded file:border file:border-[var(--ops-border)] file:bg-transparent file:px-3 file:py-1.5 file:text-xs file:font-semibold"
        />
        <textarea
          name="payloadText"
          rows={4}
          placeholder={"codigo,nombre,stock,precio\nSKU-001,Mouse G203,3,89000"}
          className="ops-mono w-full rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-3 py-2 text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)]"
        />
        <OpsActionButton type="submit" variant="primary" disabled={pending}>
          {pending ? "Sincronizando…" : "Sincronizar Eleventa"}
        </OpsActionButton>
      </form>
    </OpsPanel>
  );
}
