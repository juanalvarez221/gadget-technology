/** Shared analytics event vocabulary (safe for client + server). */

export const ANALYTICS_EVENT_KINDS = [
  "product_view",
  "product_dwell",
  "page_view",
  "page_dwell",
  "catalog_impression",
  "add_to_cart",
  "checkout_start",
  "checkout_complete",
  "recommendation_impression",
  "recommendation_click",
] as const;

export type AnalyticsEventKind = (typeof ANALYTICS_EVENT_KINDS)[number];
