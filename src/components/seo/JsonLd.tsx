import type { JsonLd as JsonLdData } from "@/lib/seo/jsonLd";

/**
 * Renders schema.org JSON-LD. Safe for RSC: no client JS required.
 * Google recommends a single script with application/ld+json.
 */
export function JsonLd({ data, id }: { data: JsonLdData; id?: string }) {
  return (
    <script
      id={id}
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }}
    />
  );
}
