import { EmptyState } from "@/components/shared/EmptyState";
import {
  getChatMemoryTurns,
  getChatRetentionDays,
  listRecentChatSessions,
} from "@/modules/inspector/chatPersistence.server";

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

export async function ConversationsPanel() {
  const sessions = await listRecentChatSessions(8);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-xl border border-border/60 bg-background/40 p-5">
        <h3 className="mb-4 text-sm font-semibold">Recientes</h3>

        {sessions === null && (
          <EmptyState
            className="p-6"
            title="Chat sin guardar"
            description="Activá la persistencia para ver las sesiones acá."
          />
        )}

        {sessions?.length === 0 && (
          <EmptyState
            className="p-6"
            title="Sin sesiones"
            description="Aparecen cuando alguien habla con el Inspector."
          />
        )}

        {sessions && sessions.length > 0 && (
          <ul className="divide-y divide-border">
            {sessions.map((session) => (
              <li key={session.id} className="py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-medium tabular-nums">
                    {session.messageCount}{" "}
                    {session.messageCount === 1 ? "mensaje" : "mensajes"}
                  </span>
                  <span className="text-xs text-muted">
                    {formatTimestamp(session.lastMessageAt ?? session.createdAt)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-muted">
                  {session.lastUserMessage ?? "Sin mensaje del visitante"}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-xl border border-border/60 bg-background/40 p-5">
        <h3 className="mb-4 text-sm font-semibold">Memoria</h3>
        <dl className="space-y-3 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Contexto al modelo</dt>
            <dd className="tabular-nums">{getChatMemoryTurns()} turnos</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="text-muted">Retención</dt>
            <dd className="tabular-nums">{getChatRetentionDays()} días</dd>
          </div>
        </dl>
      </section>
    </div>
  );
}
