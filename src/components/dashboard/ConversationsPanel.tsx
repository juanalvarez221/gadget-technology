import { MessagesSquare } from "lucide-react";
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

/**
 * Real conversation activity from `chat_sessions`. Never renders invented
 * customers: when persistence is off or empty it says so explicitly.
 */
export async function ConversationsPanel() {
  const sessions = await listRecentChatSessions(8);

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Conversaciones recientes</h3>

        {sessions === null && (
          <EmptyState
            className="p-8"
            icon={<MessagesSquare className="h-6 w-6" aria-hidden />}
            title="Persistencia de chat desactivada"
            description="Configurá las credenciales de Supabase del servidor y CHAT_PERSISTENCE para registrar sesiones reales del Inspector."
          />
        )}

        {sessions?.length === 0 && (
          <EmptyState
            className="p-8"
            icon={<MessagesSquare className="h-6 w-6" aria-hidden />}
            title="Todavía no hay conversaciones"
            description="Cuando alguien hable con el Inspector, la sesión aparece acá con su actividad real."
          />
        )}

        {sessions && sessions.length > 0 && (
          <ul className="divide-y divide-border">
            {sessions.map((session) => (
              <li key={session.id} className="py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="font-mono text-xs font-medium">
                    {session.id.slice(0, 8)}
                  </span>
                  <span className="text-xs text-muted">
                    {formatTimestamp(session.lastMessageAt ?? session.createdAt)}
                  </span>
                </div>
                <p className="mt-1 line-clamp-2 text-muted">
                  {session.lastUserMessage ?? "Sesión sin mensajes del visitante"}
                </p>
                <span className="mt-1 inline-block rounded-full bg-surface px-2 py-0.5 text-xs text-cyan">
                  {session.messageCount}{" "}
                  {session.messageCount === 1 ? "mensaje" : "mensajes"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="glass-card rounded-xl p-6">
        <h3 className="mb-4 font-semibold">Memoria y retención</h3>
        <dl className="space-y-3 text-sm">
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Turnos enviados al modelo</dt>
            <dd className="font-mono">{getChatMemoryTurns()}</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Retención de sesiones</dt>
            <dd className="font-mono">{getChatRetentionDays()} días</dd>
          </div>
          <div className="flex items-center justify-between gap-3">
            <dt className="text-muted">Identificación del visitante</dt>
            <dd className="font-mono">token opaco</dd>
          </div>
        </dl>
        <p className="mt-4 text-xs leading-relaxed text-muted">
          Solo se guardan los últimos turnos necesarios para responder. El
          navegador nunca recibe un identificador con datos personales y la purga
          corre sobre <code>purge_expired_chat_data</code>.
        </p>
      </div>
    </div>
  );
}
