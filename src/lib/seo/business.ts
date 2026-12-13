/**
 * Local business identity for Medellín SEO (NAP + geo).
 *
 * Keep NAP identical to Google Business Profile when claimed.
 * Optional street via BUSINESS_STREET_ADDRESS. never invent one.
 */

import { SITE_NAME } from "@/lib/constants";
import { getWhatsAppNumber } from "@/lib/whatsapp";
import { absoluteUrl, getSiteOrigin } from "@/lib/seo/urls";

export const BUSINESS_CITY = "Medellín";
export const BUSINESS_REGION = "Antioquia";
export const BUSINESS_COUNTRY = "CO";
export const BUSINESS_COUNTRY_NAME = "Colombia";
export const BUSINESS_LOCALE = "es-CO";

/** Punto físico confirmado (NAP). Env puede sobrescribir la calle. */
export const BUSINESS_VENUE = "Centro Comercial Monterrey";
export const BUSINESS_LOCAL = "Local 247";
export const BUSINESS_STREET_DEFAULT = "CC Monterrey Local 247";

/** Default public description. local intent without stuffing. */
export const BUSINESS_SEO_DESCRIPTION =
  `Portátiles, tablets, monitores y periféricos nuevos con garantía en ${BUSINESS_CITY}. ` +
  `Asesoría experta para elegir bien, envíos a toda ${BUSINESS_COUNTRY_NAME} y contraentrega en el Valle de Aburrá.`;

/** Título principal (≤ 60 caracteres): intención local primero, marca al final. */
export const BUSINESS_SEO_TITLE = `Portátiles y tecnología en ${BUSINESS_CITY} | ${SITE_NAME}`;

export function getBusinessStreetAddress(
  env: Record<string, string | undefined> = process.env
): string | undefined {
  const street =
    env.NEXT_PUBLIC_BUSINESS_STREET_ADDRESS?.trim() ||
    env.BUSINESS_STREET_ADDRESS?.trim();
  return street || BUSINESS_STREET_DEFAULT;
}

/** Línea lista para el Inspector / WhatsApp / ficha de contacto. */
export function formatBusinessStorefrontLine(
  env: Record<string, string | undefined> = process.env
): string {
  const street = getBusinessStreetAddress(env) ?? BUSINESS_STREET_DEFAULT;
  return `${street}, ${BUSINESS_CITY}, ${BUSINESS_REGION}.`;
}

/** E.164 → +57 305 248 2799 for schema / visible NAP. */
export function formatBusinessPhoneDisplay(e164?: string): string {
  const digits = (e164 ?? getWhatsAppNumber()).replace(/\D/g, "");
  if (digits.length === 12 && digits.startsWith("57")) {
    const local = digits.slice(2);
    return `+57 ${local.slice(0, 3)} ${local.slice(3, 6)} ${local.slice(6)}`;
  }
  if (digits.length === 10) {
    return `+57 ${digits.slice(0, 3)} ${digits.slice(3, 6)} ${digits.slice(6)}`;
  }
  return `+${digits}`;
}

export function getBusinessTelephoneTelHref(e164?: string): string {
  const digits = (e164 ?? getWhatsAppNumber()).replace(/\D/g, "");
  return `tel:+${digits}`;
}

export function getBusinessPostalAddress(
  env: Record<string, string | undefined> = process.env
) {
  const street = getBusinessStreetAddress(env);
  return {
    "@type": "PostalAddress" as const,
    ...(street ? { streetAddress: street } : {}),
    addressLocality: BUSINESS_CITY,
    addressRegion: BUSINESS_REGION,
    addressCountry: BUSINESS_COUNTRY,
  };
}

export function getBusinessIdentity(
  env: Record<string, string | undefined> = process.env
) {
  const origin = getSiteOrigin(env);
  const phone = getWhatsAppNumber();
  return {
    name: SITE_NAME,
    url: origin,
    logo: absoluteUrl("/gadget-logo.png", env),
    telephone: formatBusinessPhoneDisplay(phone),
    telephoneE164: phone,
    email: env.BUSINESS_PUBLIC_EMAIL?.trim() || undefined,
    description: BUSINESS_SEO_DESCRIPTION,
    address: getBusinessPostalAddress(env),
    areaServed: [
      {
        "@type": "City" as const,
        name: BUSINESS_CITY,
        containedInPlace: {
          "@type": "AdministrativeArea" as const,
          name: BUSINESS_REGION,
        },
      },
      {
        "@type": "Country" as const,
        name: BUSINESS_COUNTRY_NAME,
      },
    ],
  };
}
