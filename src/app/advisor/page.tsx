import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { AdvisorPanel } from "@/components/advisor/AdvisorPanel";
import { SITE_NAME } from "@/lib/constants";

const DESCRIPTION = `Consultá al Inspector de ${SITE_NAME}: filtra el catálogo según tu uso y presupuesto.`;

export const metadata: Metadata = {
  title: "Asesoría del Inspector",
  description: DESCRIPTION,
  alternates: { canonical: "/advisor" },
  openGraph: {
    title: `Asesoría del Inspector | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: "/advisor",
  },
};

export default function AdvisorPage() {
  return (
    <PageShell>
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
        <AdvisorPanel />
      </div>
    </PageShell>
  );
}
