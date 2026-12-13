import { notFound } from "next/navigation";
import { ConversationTranscript } from "@/components/dashboard/ConversationTranscript";
import { OpsPageHeader } from "@/components/dashboard/ops";
import { requirePermission } from "@/lib/auth/authorize.server";
import { getOpsConversationDetail } from "@/modules/inspector/opsConversations.server";

export const metadata = {
  title: "Asesoría | Gadget",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function DashboardConversationDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requirePermission("conversations:read", "/dashboard/conversations");
  const { id } = await params;
  const conversation = await getOpsConversationDetail(id);

  if (!conversation) {
    notFound();
  }

  return (
    <div className="space-y-4">
      <OpsPageHeader
        title="Transcript"
        description={`Sesión · ${conversation.messageCount} mensajes`}
      />
      <ConversationTranscript conversation={conversation} />
    </div>
  );
}
