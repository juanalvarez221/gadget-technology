import { SectionHeader } from "@/components/shared/SectionHeader";
import { ConversationsPanel } from "@/components/dashboard/ConversationsPanel";
import { requirePermission } from "@/lib/auth/authorize.server";
import { getConversationsSnapshot } from "@/lib/dashboard/queries.server";

export const metadata = {
  title: "Asesorías | Operaciones",
  robots: { index: false, follow: false },
};

export default async function DashboardConversationsPage() {
  await requirePermission("conversations:read", "/dashboard/conversations");
  const conversations = await getConversationsSnapshot();

  return (
    <div className="space-y-8">
      <SectionHeader
        title="Asesorías"
        description="Chats del Inspector en la tienda."
      />

      {conversations.available && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
            <p className="text-xs text-muted">Sesiones</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {conversations.totalSessions}
            </p>
          </div>
          <div className="rounded-xl border border-border/60 bg-background/40 px-4 py-3">
            <p className="text-xs text-muted">Mensajes</p>
            <p className="mt-1 text-2xl font-bold tabular-nums">
              {conversations.totalMessages}
            </p>
          </div>
        </div>
      )}

      <ConversationsPanel />
    </div>
  );
}
