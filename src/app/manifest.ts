import type { MetadataRoute } from "next";
import { SITE_NAME } from "@/lib/constants";
import { BUSINESS_SEO_DESCRIPTION } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: `${SITE_NAME} · Tecnología en Medellín`,
    short_name: SITE_NAME,
    description: BUSINESS_SEO_DESCRIPTION,
    lang: "es-CO",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#080809",
    theme_color: "#080809",
    categories: ["shopping", "business"],
    icons: [
      { src: "/favicon.ico", sizes: "any", type: "image/x-icon" },
      { src: "/gadget-logo.png", sizes: "959x1024", type: "image/jpeg", purpose: "any" },
    ],
  };
}
