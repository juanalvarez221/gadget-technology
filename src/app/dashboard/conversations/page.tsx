import { SectionHeader } from "@/components/shared/SectionHeader";
import { ConversationsPanel } from "@/components/dashboard/ConversationsPanel";
import { requirePermission } from "@/lib/auth/authorize.server";
import { getConversationsSnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Conversaciones | Centro de control",
  robots: { index: false, follow: false },
};

export default async function DashboardConversationsPage() {
  await requirePermission("conversations:read", "/dashboard/conversations");
  const conversations = await getConversationsSnapshot();

  return (
    <div className="space-y-8">
      <SectionHeader
        badge="Conversaciones"
        title="Asesorías del Inspector."
        description="Volumen y actividad real de las sesiones registradas por la persistencia de chat."
      />

      {conversations.available && (
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="lab-card rounded-xl p-5">
            <p className="type-kicker text-muted">Sesiones registradas</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {conversations.totalSessions}
            </p>
          </div>
          <div className="lab-card rounded-xl p-5">
            <p className="type-kicker text-muted">Mensajes almacenados</p>
            <p className="mt-2 text-3xl font-bold tabular-nums">
              {conversations.totalMessages}
            </p>
          </div>
        </div>
      )}

      <ConversationsPanel />
    </div>
  );
}
