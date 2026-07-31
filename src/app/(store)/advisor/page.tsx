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
    <PageShell className="min-h-[100dvh]">
      <div className="mx-auto flex w-full max-w-5xl flex-col px-3 py-4 sm:px-6 sm:py-8 lg:px-8 lg:py-10">
        <AdvisorPanel />
      </div>
    </PageShell>
  );
}
