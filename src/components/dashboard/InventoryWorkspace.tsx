"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import { InventoryEditor } from "@/components/dashboard/InventoryEditor";
import { InventoryImportPanel } from "@/components/dashboard/InventoryImportPanel";
import type { InventoryRow } from "@/lib/dashboard/queries.server";

type TabId = "stock" | "low" | "import";

interface InventoryWorkspaceProps {
  rows: readonly InventoryRow[];
  lowStock: readonly InventoryRow[];
  canWrite: boolean;
  threshold: number;
}

export function InventoryWorkspace({
  rows,
  lowStock,
  canWrite,
  threshold,
}: InventoryWorkspaceProps) {
  const [tab, setTab] = useState<TabId>(lowStock.length > 0 ? "low" : "stock");

  const tabs: { id: TabId; label: string; count?: number }[] = [
    { id: "low", label: "Stock bajo", count: lowStock.length },
    { id: "stock", label: "Todo", count: rows.length },
    ...(canWrite ? [{ id: "import" as const, label: "Importar" }] : []),
  ];

  return (
    <div className="space-y-6">
      <div
        role="tablist"
        aria-label="Secciones de inventario"
        className="flex flex-wrap gap-1 border-b border-border/70 pb-px"
      >
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setTab(item.id)}
              className={cn(
                "relative -mb-px px-3 py-2 text-sm font-medium transition-colors",
                active
                  ? "border-b-2 border-gadget text-foreground"
                  : "text-muted hover:text-foreground"
              )}
            >
              {item.label}
              {item.count !== undefined ? (
                <span className="ml-1.5 tabular-nums text-muted">{item.count}</span>
              ) : null}
            </button>
          );
        })}
      </div>

      {tab === "low" && (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Disponible ≤ {threshold}. Editá la bodega fila a fila.
          </p>
          <InventoryEditor
            rows={lowStock}
            emphasizeLow
            canWrite={canWrite}
            threshold={threshold}
          />
        </div>
      )}

      {tab === "stock" && (
        <div className="space-y-3">
          <p className="text-sm text-muted">
            Ajuste manual por producto. Disponible = bodega − reservado.
          </p>
          <InventoryEditor
            rows={rows}
            canWrite={canWrite}
            threshold={threshold}
          />
        </div>
      )}

      {tab === "import" && canWrite && <InventoryImportPanel />}
    </div>
  );
}
