/**
 * SEO module entry. URL helpers + local business identity.
 */

export {
  DEFAULT_OG_IMAGE,
  FALLBACK_SITE_URL,
  NON_INDEXABLE_PATHS,
  absoluteUrl,
  getSiteOrigin,
  hasConfiguredSiteUrl,
  isIndexablePath,
} from "@/lib/seo/urls";

export {
  BUSINESS_CITY,
  BUSINESS_REGION,
  BUSINESS_COUNTRY,
  BUSINESS_COUNTRY_NAME,
  BUSINESS_LOCALE,
  BUSINESS_SEO_DESCRIPTION,
  BUSINESS_SEO_TITLE,
  BUSINESS_VENUE,
  BUSINESS_LOCAL,
  BUSINESS_STREET_DEFAULT,
  formatBusinessPhoneDisplay,
  formatBusinessStorefrontLine,
  getBusinessIdentity,
  getBusinessPostalAddress,
  getBusinessStreetAddress,
  getBusinessTelephoneTelHref,
} from "@/lib/seo/business";
