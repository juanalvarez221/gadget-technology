import type { NextConfig } from "next";
import {
  buildSecurityHeaders,
  connectSrcFromEnv,
} from "./src/lib/security/headers";

const isProduction = process.env.NODE_ENV === "production";

const nextConfig: NextConfig = {
  // Imagen runtime mínima para Docker en el VPS Hostinger (`deploy/vps`).
  output: "standalone",
  poweredByHeader: false,
  images: {
    qualities: [75, 90, 100],
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048, 2560, 3840],
    imageSizes: [32, 48, 64, 96, 128, 256, 384, 512, 768, 1024, 1536, 2048, 3840],
  },
  async headers() {
    const base = buildSecurityHeaders({
      isProduction,
      connectSrc: connectSrcFromEnv(),
    });

    const opsHardening = [
      { key: "Cache-Control", value: "no-store, no-cache, must-revalidate, private" },
      { key: "Pragma", value: "no-cache" },
      { key: "Referrer-Policy", value: "no-referrer" },
      { key: "Cross-Origin-Resource-Policy", value: "same-origin" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive, nosnippet, noimageindex" },
    ];

    return [
      {
        source: "/:path*",
        headers: base,
      },
      {
        source: "/auth/:path*",
        headers: opsHardening,
      },
      {
        source: "/dashboard/:path*",
        headers: opsHardening,
      },
      {
        source: "/dashboard",
        headers: opsHardening,
      },
      {
        source: "/auth/login",
        headers: opsHardening,
      },
    ];
  },
};

export default nextConfig;
