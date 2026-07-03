import { PageShell } from "@/components/shared/PageShell";
import { SectionHeader } from "@/components/shared/SectionHeader";
import { AdvisorPanel } from "@/components/advisor/AdvisorPanel";

export const metadata = {
  title: "Asesórate con Gadget",
  description: "Chatea con Gadget, tu asesor tecnológico experto. Dile qué necesitas y tu presupuesto, y te dice qué comprar.",
};

export default function AdvisorPage() {
  return (
    <PageShell>
      <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 lg:px-8">
        <SectionHeader
          badge="Chatea con Gadget"
          title="Asesórate con Gadget antes de comprar."
          description="Cuéntale a Gadget qué estás buscando, cuánto quieres invertir y para qué lo necesitas. Te recomienda el equipo correcto — como un experto de confianza, no un bot genérico."
        />
        <AdvisorPanel />
      </div>
    </PageShell>
  );
}
