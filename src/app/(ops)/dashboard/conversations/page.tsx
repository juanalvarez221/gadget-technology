import {
  ConversationsMemoryPanel,
  ConversationsSessionsTable,
} from "@/components/dashboard/ConversationsPanel";
import { OpsMetricCard, OpsPageHeader } from "@/components/dashboard/ops";
import { requirePermission } from "@/lib/auth/authorize.server";
import {
  getChatMemoryTurns,
  getChatRetentionDays,
} from "@/modules/inspector/chatPersistence.server";
import { listOpsConversations } from "@/modules/inspector/opsConversations.server";

export const metadata = {
  title: "Asesorías | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardConversationsPage() {
  await requirePermission("conversations:read", "/dashboard/conversations");
  const sessions = await listOpsConversations(100);
  const memoryTurns = getChatMemoryTurns();
  const retentionDays = getChatRetentionDays();

  const totalMessages =
    sessions?.reduce((sum, s) => sum + s.messageCount, 0) ?? 0;

  return (
    <div className="space-y-4">
      <OpsPageHeader
        title="Asesorías"
        description="Sesiones del Inspector. Abrí una fila para el transcript."
      />

      {sessions !== null ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          <OpsMetricCard
            label="Sesiones"
            value={sessions.length.toLocaleString("es-CO")}
            hint="Chats iniciados con el Inspector."
          />
          <OpsMetricCard
            label="Mensajes"
            value={totalMessages.toLocaleString("es-CO")}
            hint="Volumen total de mensajes en esas sesiones."
          />
          <OpsMetricCard
            label="Con cuenta"
            value={sessions
              .filter((s) => s.linkedToAccount)
              .length.toLocaleString("es-CO")}
            hint="Sesiones ligadas a un usuario logueado."
          />
        </div>
      ) : null}

      <div className="grid gap-4 lg:grid-cols-[1fr_240px]">
        <ConversationsSessionsTable sessions={sessions} />
        <ConversationsMemoryPanel
          memoryTurns={memoryTurns}
          retentionDays={retentionDays}
        />
      </div>
    </div>
  );
}
