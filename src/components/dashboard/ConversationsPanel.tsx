"use client";

import { useMemo } from "react";
import { useRouter } from "next/navigation";
import { ChevronRight } from "lucide-react";
import {
  OpsEmpty,
  OpsPanel,
  OpsTanStackTable,
  type OpsTanStackColumnDef,
} from "@/components/dashboard/ops";
import { Badge } from "@/components/ui/badge";
import type { OpsConversationListItem } from "@/modules/inspector/opsConversations.server";

function formatTimestamp(value: string | null): string {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("es-CO", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "America/Bogota",
  }).format(date);
}

function previewText(value: string | null): string {
  if (!value) return "Sin mensaje del visitante";
  const trimmed = value.replace(/\s+/g, " ").trim();
  return trimmed.length > 110 ? `${trimmed.slice(0, 109)}…` : trimmed;
}

export function ConversationsSessionsTable({
  sessions,
}: {
  sessions: OpsConversationListItem[] | null;
}) {
  const router = useRouter();

  const columns = useMemo<OpsTanStackColumnDef<OpsConversationListItem>[]>(
    () => [
      {
        id: "preview",
        header: "Consulta",
        cell: ({ row }) => (
          <div className="min-w-0 max-w-lg">
            <p className="line-clamp-1 font-medium text-[var(--ops-text-primary)]">
              {previewText(
                row.original.firstUserMessage ?? row.original.lastUserMessage
              )}
            </p>
            {row.original.lastUserMessage &&
            row.original.firstUserMessage &&
            row.original.lastUserMessage !== row.original.firstUserMessage ? (
              <p className="mt-0.5 line-clamp-1 text-xs text-[var(--ops-text-secondary)]">
                Último: {previewText(row.original.lastUserMessage)}
              </p>
            ) : null}
          </div>
        ),
      },
      {
        id: "messages",
        header: "Turnos",
        cell: ({ row }) => (
          <span className="ops-mono font-medium">
            {row.original.messageCount}{" "}
            <span className="font-sans font-normal text-[var(--ops-text-secondary)]">
              {row.original.messageCount === 1 ? "msg" : "msgs"}
            </span>
          </span>
        ),
      },
      {
        id: "recs",
        header: "Sugeridos",
        cell: ({ row }) =>
          row.original.recommendedSlugs.length > 0 ? (
            <Badge variant="secondary">
              {row.original.recommendedSlugs.length}
            </Badge>
          ) : (
            <span className="text-[var(--ops-text-tertiary)]">—</span>
          ),
      },
      {
        id: "when",
        header: "Actividad",
        cell: ({ row }) => (
          <span className="text-[var(--ops-text-secondary)]">
            {formatTimestamp(
              row.original.lastMessageAt ?? row.original.createdAt
            )}
          </span>
        ),
      },
    ],
    []
  );

  return (
    <OpsPanel
      title="Historial"
      description="Abrí una sesión para leer el hilo completo con el Inspector."
    >
      {sessions === null ? (
        <OpsEmpty
          title="Chat sin guardar"
          description="Activá la persistencia para ver las sesiones acá."
        />
      ) : sessions.length === 0 ? (
        <OpsEmpty
          title="Sin sesiones"
          description="Aparecen cuando alguien habla con el Inspector."
        />
      ) : (
        <OpsTanStackTable
          columns={columns}
          data={sessions}
          getRowId={(row) => row.id}
          searchable
          searchPlaceholder="Buscar en previews…"
          emptyState={{ title: "Sin sesiones" }}
          onRowClick={(row) =>
            router.push(`/dashboard/conversations/${row.id}`)
          }
          rowActions={() => (
            <ChevronRight
              className="ml-auto size-4 text-[var(--ops-text-tertiary)]"
              aria-hidden
            />
          )}
        />
      )}
    </OpsPanel>
  );
}

export function ConversationsMemoryPanel({
  memoryTurns,
  retentionDays,
}: {
  memoryTurns: number;
  retentionDays: number;
}) {
  return (
    <OpsPanel title="Memoria" description="Cómo se guarda el hilo.">
      <dl className="space-y-4 text-sm">
        <div className="flex items-center justify-between gap-3 border-b border-[var(--ops-border)] pb-3">
          <dt className="text-[var(--ops-text-secondary)]">Contexto al modelo</dt>
          <dd className="ops-mono">
            <Badge variant="secondary">{memoryTurns} turnos</Badge>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-[var(--ops-text-secondary)]">Retención</dt>
          <dd className="ops-mono">
            <Badge variant="secondary">{retentionDays} días</Badge>
          </dd>
        </div>
      </dl>
      <p className="mt-4 text-xs leading-relaxed text-[var(--ops-text-tertiary)]">
        El historial completo queda en el panel para seguimiento comercial. Los
        logs de servidor no registran transcripts.
      </p>
    </OpsPanel>
  );
}
