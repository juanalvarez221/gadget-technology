"use client";

import { useActionState, useRef, useState } from "react";
import { cn } from "@/lib/cn";
import {
  INITIAL_INVENTORY_ACTION_STATE,
  commitInventoryImportAction,
  previewInventoryImportAction,
  type InventoryActionState,
} from "@/modules/admin/inventory/inventoryActions.server";

function StatusBanner({ state }: { state: InventoryActionState }) {
  if (state.status === "idle" || !state.message) return null;
  return (
    <p
      role="status"
      className={cn(
        "rounded-lg border px-3 py-2 text-sm",
        state.status === "success"
          ? "border-border bg-muted/50 text-foreground"
          : "border-destructive/40 bg-destructive/10 text-destructive"
      )}
    >
      {state.message}
    </p>
  );
}

export function InventoryImportPanel() {
  const fileRef = useRef<HTMLInputElement>(null);
  const [mode, setMode] = useState<"set" | "delta">("set");
  const [fileName, setFileName] = useState<string | null>(null);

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

  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <p className="text-sm text-muted">
          Cargá stock desde CSV, Excel (.xlsx), TSV o JSON. Primero vista previa;
          después confirmás. No se aplica nada hasta confirmar.
        </p>
        <ul className="list-inside list-disc text-xs text-muted">
          <li>Columnas: slug o sku + on_hand (o delta / ajuste)</li>
          <li>Máx. 2.000 filas · 1,5 MB · no baja bajo lo reservado</li>
          <li>La confirmación es de un solo uso (15 min)</li>
        </ul>
      </div>

      <div className="flex flex-wrap gap-2">
        <a
          href="/api/admin/inventory/template?format=csv"
          className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted/40"
        >
          Plantilla CSV
        </a>
        <a
          href="/api/admin/inventory/template?format=xlsx&filled=1"
          className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted/40"
        >
          Excel con catálogo
        </a>
        <a
          href="/api/admin/inventory/template?format=csv&filled=1"
          className="rounded-md border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted/40"
        >
          CSV con catálogo
        </a>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-sm font-medium">Modo por defecto</legend>
        <div className="flex flex-wrap gap-4 text-sm">
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="modeUi"
              checked={mode === "set"}
              onChange={() => setMode("set")}
            />
            Reemplazar (on_hand absoluto)
          </label>
          <label className="inline-flex items-center gap-2">
            <input
              type="radio"
              name="modeUi"
              checked={mode === "delta"}
              onChange={() => setMode("delta")}
            />
            Ajuste (+/− sobre bodega actual)
          </label>
        </div>
      </fieldset>

      <form action={previewAction} className="space-y-4">
        <input type="hidden" name="mode" value={mode} />

        <div
          className={cn(
            "rounded-lg border border-dashed border-border bg-background/40 px-4 py-6 text-center",
            fileName && "border-solid border-gadget/40"
          )}
        >
          <label className="cursor-pointer space-y-1">
            <span className="block text-sm font-medium">
              {fileName ? fileName : "Elegí o soltá un archivo"}
            </span>
            <span className="block text-xs text-muted">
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
                const f = e.target.files?.[0];
                setFileName(f?.name ?? null);
              }}
            />
          </label>
          {fileName && (
            <button
              type="button"
              className="mt-3 text-xs text-muted underline"
              onClick={() => {
                setFileName(null);
                if (fileRef.current) fileRef.current.value = "";
              }}
            >
              Quitar archivo
            </button>
          )}
        </div>

        <div>
          <label htmlFor="payloadText" className="text-sm font-medium">
            O pegá datos
          </label>
          <textarea
            id="payloadText"
            name="payloadText"
            rows={7}
            disabled={previewPending}
            placeholder={
              mode === "set"
                ? "slug,on_hand\nlogitech-g203,25\n"
                : "sku,delta\nSKU-001,-2\n"
            }
            className="mt-2 w-full rounded-lg border border-border bg-background px-3 py-2 font-mono text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>

        <button
          type="submit"
          disabled={previewPending}
          className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
        >
          {previewPending ? "Analizando…" : "Vista previa"}
        </button>
      </form>

      <StatusBanner state={previewState} />
      <StatusBanner state={commitState} />

      {preview && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
            <p>
              Formato <span className="font-medium">{preview.format}</span>
              {" · "}
              <span className="tabular-nums text-foreground">
                {preview.okCount} listos
              </span>
              {preview.errorCount > 0 && (
                <>
                  {" · "}
                  <span className="tabular-nums text-destructive">
                    {preview.errorCount} con error
                  </span>
                </>
              )}
            </p>
            <p className="text-xs text-muted">
              Caduca{" "}
              {new Intl.DateTimeFormat("es-CO", {
                timeStyle: "short",
                dateStyle: "short",
              }).format(new Date(preview.expiresAt))}
            </p>
          </div>

          <div className="overflow-x-auto rounded-lg border border-border">
            <table className="w-full min-w-[720px] text-sm">
              <thead>
                <tr className="border-b border-border bg-muted/30 text-left text-muted">
                  <th className="px-3 py-2 font-medium">#</th>
                  <th className="px-3 py-2 font-medium">Clave</th>
                  <th className="px-3 py-2 font-medium">Producto</th>
                  <th className="px-3 py-2 text-right font-medium">Actual</th>
                  <th className="px-3 py-2 text-right font-medium">Cambio</th>
                  <th className="px-3 py-2 text-right font-medium">Nuevo</th>
                  <th className="px-3 py-2 font-medium">Estado</th>
                </tr>
              </thead>
              <tbody>
                {preview.rows.map((row) => (
                  <tr
                    key={`${row.sourceRow}-${row.key}`}
                    className="border-b border-border last:border-0"
                  >
                    <td className="px-3 py-2 tabular-nums text-muted">
                      {row.sourceRow}
                    </td>
                    <td className="px-3 py-2 font-mono text-xs">
                      {row.key}
                      <span className="ml-1 text-muted">({row.keyKind})</span>
                    </td>
                    <td className="px-3 py-2">
                      {row.name ?? "—"}
                      {row.slug && (
                        <div className="text-xs text-muted">{row.slug}</div>
                      )}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {row.currentOnHand ?? "—"}
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums">
                      {row.mode === "delta"
                        ? `${row.quantity > 0 ? "+" : ""}${row.quantity}`
                        : `→ ${row.quantity}`}
                    </td>
                    <td className="px-3 py-2 text-right font-medium tabular-nums">
                      {row.nextOnHand ?? "—"}
                    </td>
                    <td
                      className={cn(
                        "px-3 py-2 text-xs",
                        row.status === "ok"
                          ? "text-foreground"
                          : "text-destructive"
                      )}
                    >
                      {row.status === "ok" ? "OK" : row.message ?? "Error"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {preview.total > preview.rows.length && (
            <p className="text-xs text-muted">
              Mostrando {preview.rows.length} de {preview.total} filas en pantalla;
              al confirmar se aplican todas las válidas.
            </p>
          )}

          {canCommit && token && (
            <form action={commitAction}>
              <input type="hidden" name="token" value={token} />
              <button
                type="submit"
                disabled={commitPending}
                className="rounded-lg bg-foreground px-4 py-2 text-sm font-medium text-background disabled:opacity-60"
              >
                {commitPending
                  ? "Aplicando…"
                  : `Confirmar ${preview.okCount} cambio(s)`}
              </button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
