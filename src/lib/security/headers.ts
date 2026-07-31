/**
 * Cabeceras HTTP de seguridad.
 *
 * CSP va en Report-Only a propósito: Next.js aún emite scripts/estilos inline,
 * y forzar CSP estricto sin nonces rompería la app. Report-Only recoge
 * violaciones sin bloquear. Este módulo lo importa `next.config.ts` y no
 * debe tener dependencias externas.
 */

export interface SecurityHeader {
  key: string;
  value: string;
}

export interface SecurityHeaderOptions {
  isProduction: boolean;
  /** Extra origins the browser may call (Supabase, Upstash, analytics). */
  connectSrc?: string[];
  /** Optional endpoint for CSP violation reports. */
  reportUri?: string;
}

/** Wompi hosts used by Checkout Web / the widget. */
const WOMPI_HOSTS = ["https://checkout.wompi.co", "https://*.wompi.co"];

export const PERMISSIONS_POLICY = [
  "accelerometer=()",
  "autoplay=(self)",
  "camera=()",
  "display-capture=()",
  "encrypted-media=()",
  "fullscreen=(self)",
  "geolocation=()",
  "gyroscope=()",
  "magnetometer=()",
  "microphone=()",
  "payment=(self)",
  "usb=()",
].join(", ");

export function buildContentSecurityPolicy(
  options: SecurityHeaderOptions
): string {
  const connect = ["'self'", ...WOMPI_HOSTS, ...(options.connectSrc ?? [])];
  // Dev needs eval for React Refresh / Turbopack HMR.
  const scriptSrc = [
    "'self'",
    "'unsafe-inline'",
    ...(options.isProduction ? [] : ["'unsafe-eval'"]),
    ...WOMPI_HOSTS,
  ];

  const directives: string[] = [
    `default-src 'self'`,
    `base-uri 'self'`,
    `object-src 'none'`,
    `frame-ancestors 'none'`,
    `form-action 'self' ${WOMPI_HOSTS.join(" ")}`,
    `script-src ${scriptSrc.join(" ")}`,
    `style-src 'self' 'unsafe-inline'`,
    `img-src 'self' data: blob: https:`,
    `media-src 'self' blob:`,
    `font-src 'self' data:`,
    `connect-src ${connect.join(" ")}`,
    `frame-src 'self' ${WOMPI_HOSTS.join(" ")}`,
    `worker-src 'self' blob:`,
    `manifest-src 'self'`,
  ];

  if (options.isProduction) directives.push("upgrade-insecure-requests");
  if (options.reportUri) directives.push(`report-uri ${options.reportUri}`);

  return directives.join("; ");
}

export function buildSecurityHeaders(
  options: SecurityHeaderOptions
): SecurityHeader[] {
  const headers: SecurityHeader[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    { key: "Permissions-Policy", value: PERMISSIONS_POLICY },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "X-DNS-Prefetch-Control", value: "off" },
    {
      key: "Content-Security-Policy-Report-Only",
      value: buildContentSecurityPolicy(options),
    },
  ];

  // HSTS only over HTTPS: sending it from a local http dev server would pin
  // localhost to https in the browser.
  if (options.isProduction) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}

/** Origins read from public env so the CSP does not block Supabase/Upstash. */
export function connectSrcFromEnv(
  env: Record<string, string | undefined> = process.env
): string[] {
  const origins = new Set<string>();
  for (const name of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SITE_URL"]) {
    const raw = env[name]?.trim();
    if (!raw) continue;
    try {
      origins.add(new URL(raw).origin);
    } catch {
      // Ignore malformed env values instead of emitting an invalid CSP.
    }
  }
  return [...origins];
}
