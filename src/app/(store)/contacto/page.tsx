import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircle, MapPin, Truck, Phone } from "lucide-react";
import { PageShell } from "@/components/shared/PageShell";
import { LegalLink } from "@/components/legal/LegalLink";
import { JsonLd } from "@/components/seo/JsonLd";
import { SITE_NAME, AGENT_CTA } from "@/lib/constants";
import {
  BUSINESS_CITY,
  DEFAULT_OG_IMAGE,
  BUSINESS_COUNTRY_NAME,
  BUSINESS_REGION,
  formatBusinessPhoneDisplay,
  getBusinessStreetAddress,
  getBusinessTelephoneTelHref,
} from "@/lib/seo";
import {
  buildBreadcrumbJsonLd,
  buildContactPageJsonLd,
} from "@/lib/seo/jsonLd";
import { buildWhatsAppUrl, getWhatsAppNumber } from "@/lib/whatsapp";
import { LEGAL_ROUTES } from "@/lib/legalRoutes";

const DESCRIPTION =
  `Contactá ${SITE_NAME} en ${BUSINESS_CITY}, ${BUSINESS_REGION}. ` +
  `WhatsApp, asesoría del Inspector y envíos a toda ${BUSINESS_COUNTRY_NAME}. ` +
  `Entrega rápida en el área metropolitana de ${BUSINESS_CITY}.`;

export const metadata: Metadata = {
  title: `Contacto en ${BUSINESS_CITY}`,
  description: DESCRIPTION,
  alternates: { canonical: "/contacto" },
  openGraph: {
    title: `Contacto | ${SITE_NAME} | ${BUSINESS_CITY}`,
    description: DESCRIPTION,
    url: "/contacto",
    locale: "es_CO",
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: `Contacto | ${SITE_NAME}`,
    description: DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
};

export default function ContactoPage() {
  const phoneDisplay = formatBusinessPhoneDisplay(getWhatsAppNumber());
  const street = getBusinessStreetAddress();
  const waUrl = buildWhatsAppUrl({ type: "header" });

  return (
    <PageShell>
      <JsonLd id="contacto-jsonld" data={buildContactPageJsonLd()} />
      <JsonLd
        id="contacto-breadcrumb-jsonld"
        data={buildBreadcrumbJsonLd([
          { name: "Inicio", path: "/" },
          { name: "Contacto", path: "/contacto" },
        ])}
      />

      <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6 sm:py-16 lg:px-8">
        <p className="type-kicker text-gt-text-muted">
          {BUSINESS_CITY} · {BUSINESS_COUNTRY_NAME}
        </p>
        <h1 className="mt-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
          Contacto
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-gt-text-secondary sm:text-lg">
          Somos una tienda de tecnología con base en {BUSINESS_CITY}. Te ayudamos a
          elegir portátiles, tablets, monitores y periféricos nuevos
          con asesoría real, no con un catálogo genérico.
        </p>

        <address className="mt-10 not-italic">
          <ul className="flex flex-col gap-5">
            <li className="flex gap-3">
              <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gt-yellow" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-foreground">Ubicación</p>
                <p className="mt-1 text-sm text-gt-text-secondary">
                  {street ? `${street}, ` : ""}
                  {BUSINESS_CITY}, {BUSINESS_REGION}, {BUSINESS_COUNTRY_NAME}
                </p>
                <p className="mt-1 text-sm text-gt-text-muted">
                  Cobertura de entrega prioritaria en el Valle de Aburrá.
                </p>
              </div>
            </li>
            <li className="flex gap-3">
              <Phone className="mt-0.5 h-5 w-5 shrink-0 text-gt-yellow" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-foreground">Teléfono / WhatsApp</p>
                <a
                  href={getBusinessTelephoneTelHref()}
                  className="mt-1 inline-flex text-sm text-gt-text-secondary underline-offset-4 hover:text-gt-yellow hover:underline"
                >
                  {phoneDisplay}
                </a>
              </div>
            </li>
            <li className="flex gap-3">
              <Truck className="mt-0.5 h-5 w-5 shrink-0 text-gt-yellow" aria-hidden />
              <div>
                <p className="text-sm font-semibold text-foreground">Envíos</p>
                <p className="mt-1 text-sm text-gt-text-secondary">
                  {BUSINESS_CITY} y área metropolitana: 1 a 3 días hábiles. Resto de{" "}
                  {BUSINESS_COUNTRY_NAME}: según destinación. Detalle en la{" "}
                  <LegalLink
                    href={LEGAL_ROUTES.pedidos}
                    className="text-gt-yellow underline-offset-4 hover:underline"
                  >
                    política de pedidos
                  </LegalLink>
                  .
                </p>
              </div>
            </li>
          </ul>
        </address>

        <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
          <a
            href={waUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl bg-gt-yellow px-6 text-sm font-bold text-gt-bg transition-[transform,background-color] hover:bg-gt-yellow-hover active:scale-[0.98]"
          >
            <MessageCircle className="h-4 w-4" aria-hidden />
            Escribir por WhatsApp
          </a>
          <Link
            href="/advisor"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-gt-border-accent px-6 text-sm font-semibold text-foreground transition-colors hover:border-gt-yellow/50 hover:text-gt-yellow"
          >
            {AGENT_CTA}
          </Link>
          <Link
            href="/catalog"
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-xl border border-gt-border-accent px-6 text-sm font-semibold text-foreground transition-colors hover:border-gt-yellow/50 hover:text-gt-yellow"
          >
            Ver vitrina
          </Link>
        </div>
      </div>
    </PageShell>
  );
}
