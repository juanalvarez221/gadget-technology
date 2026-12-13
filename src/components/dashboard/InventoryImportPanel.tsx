"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/cn";
import {
  OpsActionButton,
  OpsDataTable,
  OpsPanel,
  type OpsColumn,
} from "@/components/dashboard/ops";
import {
  commitInventoryImportAction,
  previewInventoryImportAction,
} from "@/modules/admin/inventory/inventoryActions.server";
import { INITIAL_INVENTORY_ACTION_STATE } from "@/modules/admin/inventory/inventoryActionState";
import type { InventoryImportPreviewRow } from "@/modules/admin/inventory/inventoryImportTypes";

export function InventoryImportPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"set" | "delta">("set");
  const [fileName, setFileName] = useState<string | null>(null);
  const [dismissedToken, setDismissedToken] = useState<string | null>(null);
  const previewToastKey = useRef<string | null>(null);
  const commitToastKey = useRef<string | null>(null);

  const [previewState, previewAction, previewPending] = useActionState(
    previewInventoryImportAction,
    INITIAL_INVENTORY_ACTION_STATE
  );
  const [commitState, commitAction, commitPending] = useActionState(
    commitInventoryImportAction,
    INITIAL_INVENTORY_ACTION_STATE
  );

  const token = previewState.token;
  const preview = previewState.preview;
  const canCommit =
    Boolean(token) &&
    preview !== undefined &&
    preview.okCount > 0 &&
    !previewPending &&
    !commitPending;

  const step: 1 | 2 =
    preview && token && dismissedToken !== token && commitState.status !== "success"
      ? 2
      : 1;

  useEffect(() => {
    if (previewState.status === "idle") return;
    const key = `${previewState.status}:${previewState.token ?? ""}:${previewState.message ?? ""}`;
    if (previewToastKey.current === key) return;
    previewToastKey.current = key;
    if (previewState.status === "success" && previewState.preview) {
      toast.success("Vista previa lista");
    } else if (previewState.status === "error" && previewState.message) {
      toast.error(previewState.message);
    }
  }, [previewState]);

  useEffect(() => {
    if (commitState.status === "idle") return;
    const key = `${commitState.status}:${commitState.message ?? ""}`;
    if (commitToastKey.current === key) return;
    commitToastKey.current = key;
    if (commitState.status === "success") {
      toast.success(commitState.message ?? "Importación aplicada");
    } else if (commitState.status === "error" && commitState.message) {
      toast.error(commitState.message);
    }
  }, [commitState]);

  const columns: OpsColumn<InventoryImportPreviewRow>[] = [
    {
      key: "row",
      header: "#",
      width: "48px",
      className: "ops-mono text-[var(--ops-text-tertiary)]",
      render: (row) => row.sourceRow,
    },
    {
      key: "key",
      header: "Clave",
      className: "ops-mono text-xs",
      render: (row) => (
        <span>
          {row.key}{" "}
          <span className="text-[var(--ops-text-tertiary)]">({row.keyKind})</span>
        </span>
      ),
    },
    {
      key: "name",
      header: "Producto",
      render: (row) => (
        <div>
          <div>{row.name ?? "—"}</div>
          {row.slug ? (
            <div className="ops-mono text-xs text-[var(--ops-text-tertiary)]">
              {row.slug}
            </div>
          ) : null}
        </div>
      ),
    },
    {
      key: "current",
      header: "Actual",
      align: "right",
      className: "ops-mono",
      render: (row) => row.currentOnHand ?? "—",
    },
    {
      key: "change",
      header: "Cambio",
      align: "right",
      className: "ops-mono",
      render: (row) =>
        row.mode === "delta"
          ? `${row.quantity > 0 ? "+" : ""}${row.quantity}`
          : `→ ${row.quantity}`,
    },
    {
      key: "next",
      header: "Nuevo",
      align: "right",
      className: "ops-mono font-medium",
      render: (row) => row.nextOnHand ?? "—",
    },
    {
      key: "status",
      header: "Estado",
      render: (row) => (
        <span
          className={cn(
            "text-xs",
            row.status === "ok"
              ? "text-[var(--ops-success)]"
              : "text-[var(--ops-danger)]"
          )}
        >
          {row.status === "ok" ? "OK" : row.message ?? "Error"}
        </span>
      ),
    },
  ];

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2 text-xs text-[var(--ops-text-secondary)]">
        <span
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-full border text-[10px] font-semibold",
            step === 1
              ? "border-[var(--ops-accent)] bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
              : "border-[var(--ops-border)]"
          )}
        >
          1
        </span>
        <span>Vista previa</span>
        <span className="text-[var(--ops-text-tertiary)]">→</span>
        <span
          className={cn(
            "inline-flex size-6 items-center justify-center rounded-full border text-[10px] font-semibold",
            step === 2
              ? "border-[var(--ops-accent)] bg-[var(--ops-accent-subtle)] text-[var(--ops-accent)]"
              : "border-[var(--ops-border)]"
          )}
        >
          2
        </span>
        <span>Confirmar</span>
      </div>

      {step === 1 ? (
        <OpsPanel
          title="Paso 1 · Cargar archivo"
          description="CSV, Excel, TSV o JSON. Nada se aplica hasta confirmar."
        >
          <div className="mb-4 flex flex-wrap gap-2">
            <a
              href="/api/admin/inventory/template?format=csv"
              className="rounded-md border border-[var(--ops-border)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--ops-accent)]/40 hover:bg-[var(--ops-accent-subtle)]"
            >
              Plantilla CSV
            </a>
            <a
              href="/api/admin/inventory/template?format=tsv"
              className="rounded-md border border-[var(--ops-border)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--ops-accent)]/40 hover:bg-[var(--ops-accent-subtle)]"
            >
              Plantilla TSV
            </a>
            <a
              href="/api/admin/inventory/template?format=json"
              className="rounded-md border border-[var(--ops-border)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--ops-accent)]/40 hover:bg-[var(--ops-accent-subtle)]"
            >
              Plantilla JSON
            </a>
            <a
              href="/api/admin/inventory/template?format=xlsx&filled=1"
              className="rounded-md border border-[var(--ops-border)] px-3 py-1.5 text-xs font-medium transition-colors hover:border-[var(--ops-accent)]/40 hover:bg-[var(--ops-accent-subtle)]"
            >
              Excel con catálogo
            </a>
          </div>

          <fieldset className="mb-4 space-y-2">
            <legend className="text-sm font-medium">Modo</legend>
            <div className="flex flex-wrap gap-4 text-sm">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  checked={mode === "set"}
                  onChange={() => setMode("set")}
                />
                Reemplazar (on_hand)
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  checked={mode === "delta"}
                  onChange={() => setMode("delta")}
                />
                Ajuste (+/−)
              </label>
            </div>
          </fieldset>

          <form action={previewAction} className="space-y-4">
            <input type="hidden" name="mode" value={mode} />
            <div
              className={cn(
                "rounded-[var(--ops-radius-md)] border border-dashed border-[var(--ops-border)] bg-[var(--gt-bg)] px-4 py-6 text-center",
                fileName && "border-solid border-[var(--ops-accent)]/40"
              )}
            >
              <label className="cursor-pointer space-y-1">
                <span className="block text-sm font-medium">
                  {fileName ?? "Elegí un archivo"}
                </span>
                <span className="block text-xs text-[var(--ops-text-tertiary)]">
                  .csv · .tsv · .xlsx · .json
                </span>
                <input
                  ref={fileRef}
                  type="file"
                  name="file"
                  accept=".csv,.tsv,.xlsx,.json,text/csv,application/json,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
                  disabled={previewPending}
                  className="sr-only"
                  onChange={(e) => {
                    setFileName(e.target.files?.[0]?.name ?? null);
                  }}
                />
              </label>
            </div>

            <div>
              <label htmlFor="payloadText" className="text-sm font-medium">
                O pegá datos
              </label>
              <textarea
                id="payloadText"
                name="payloadText"
                rows={6}
                disabled={previewPending}
                placeholder={
                  mode === "set"
                    ? "slug,on_hand\nlogitech-g203,25\n"
                    : "sku,delta\nSKU-001,-2\n"
                }
                className="ops-mono mt-2 w-full rounded-[var(--ops-radius-md)] border border-[var(--ops-border)] bg-[var(--gt-bg)] px-3 py-2 text-sm outline-none focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--ops-accent-ring)]"
              />
            </div>

            <OpsActionButton type="submit" variant="primary" size="md" disabled={previewPending}>
              {previewPending ? "Analizando…" : "Vista previa"}
            </OpsActionButton>
          </form>
        </OpsPanel>
      ) : null}

      {step === 2 && preview ? (
        <OpsPanel
          title="Paso 2 · Confirmar cambios"
          description={`${preview.okCount} listos · ${preview.errorCount} con error · formato ${preview.format}`}
          action={
            <OpsActionButton
              variant="ghost"
              onClick={() => setDismissedToken(token ?? null)}
            >
              Volver
            </OpsActionButton>
          }
        >
          <div className="mb-4 grid gap-3 sm:grid-cols-3">
            <div className="rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] px-3 py-2">
              <p className="text-xs text-[var(--ops-text-tertiary)]">OK</p>
              <p className="ops-mono text-lg text-[var(--ops-success)]">
                {preview.okCount}
              </p>
            </div>
            <div className="rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] px-3 py-2">
              <p className="text-xs text-[var(--ops-text-tertiary)]">Errores</p>
              <p className="ops-mono text-lg text-[var(--ops-danger)]">
                {preview.errorCount}
              </p>
            </div>
            <div className="rounded-[var(--ops-radius-sm)] border border-[var(--ops-border)] px-3 py-2">
              <p className="text-xs text-[var(--ops-text-tertiary)]">Total filas</p>
              <p className="ops-mono text-lg">{preview.total}</p>
            </div>
          </div>

          <OpsDataTable
            columns={columns}
            data={[...preview.rows]}
            getRowId={(row) => `${row.sourceRow}-${row.key}`}
            emptyState={{ title: "Sin filas en preview" }}
          />

          {canCommit && token ? (
            <form action={commitAction} className="mt-4">
              <input type="hidden" name="token" value={token} />
              <OpsActionButton type="submit" variant="primary" size="md" disabled={commitPending}>
                {commitPending
                  ? "Aplicando…"
                  : `Confirmar ${preview.okCount}`}
              </OpsActionButton>
            </form>
          ) : null}
        </OpsPanel>
      ) : null}
    </div>
  );
}
