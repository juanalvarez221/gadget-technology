import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { AdvisorPanel } from "@/components/advisor/AdvisorPanel";
import { SITE_NAME } from "@/lib/constants";
import { BUSINESS_CITY, BUSINESS_COUNTRY_NAME, DEFAULT_OG_IMAGE } from "@/lib/seo";

const DESCRIPTION =
  `Asesoría tecnológica en ${BUSINESS_CITY}: consultá al Inspector de ${SITE_NAME} ` +
  `y filtrá el catálogo según tu uso y presupuesto. Envíos a toda ${BUSINESS_COUNTRY_NAME}.`;

export const metadata: Metadata = {
  title: `Asesoría tecnológica en ${BUSINESS_CITY}`,
  description: DESCRIPTION,
  alternates: { canonical: "/advisor" },
  openGraph: {
    title: `Asesoría del Inspector | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: "/advisor",
    locale: "es_CO",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `Asesoría del Inspector | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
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
