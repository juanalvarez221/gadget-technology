import { PageShell } from "@/components/shared/PageShell";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { AdminStatsCards } from "@/components/dashboard/AdminStatsCards";
import { ProductInsightsMock } from "@/components/dashboard/ProductInsightsMock";
import { InventoryMock } from "@/components/dashboard/InventoryMock";
import { ConversationsMock } from "@/components/dashboard/ConversationsMock";
import { RecentOrdersMock } from "@/components/dashboard/RecentOrdersMock";
import { dashboardMetrics, dashboardValueProps } from "@/data/dashboardMock";
import { BarChart3 } from "lucide-react";

export const metadata = {
  title: "Centro de control comercial",
  description: "Vista conceptual de administración para Gadget Technology.",
};

export default function DashboardPage() {
  return (
    <PageShell>
      <div className="mx-auto max-w-7xl space-y-10 px-4 py-10 sm:px-6 lg:px-8">
        <SectionHeader
          badge="Visión del negocio"
          title="Centro de control comercial."
          description="Una vista conceptual de cómo Gadget Technology podría administrar productos, solicitudes, conversaciones y oportunidades desde una plataforma centralizada — sin planillas ni mensajes perdidos."
        />

        <div className="lab-card-glow rounded-2xl p-6">
          <div className="mb-4 flex items-center gap-2">
            <BarChart3 className="h-5 w-5 text-gadget" />
            <p className="text-sm font-semibold">Qué gana el dueño de la tienda</p>
          </div>
          <div className="grid gap-4 md:grid-cols-3">
            {dashboardValueProps.map((item) => (
              <div key={item.title} className="rounded-xl border border-border/60 bg-background/40 p-4">
                <h3 className="font-semibold">{item.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-muted">{item.description}</p>
              </div>
            ))}
          </div>
        </div>

        <AdminStatsCards metrics={[...dashboardMetrics]} />
        <ProductInsightsMock />
        <InventoryMock />
        <ConversationsMock />
        <RecentOrdersMock />
      </div>
    </PageShell>
  );
}
