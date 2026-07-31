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
    return [
      {
        source: "/:path*",
        headers: buildSecurityHeaders({
          isProduction,
          connectSrc: connectSrcFromEnv(),
        }),
      },
    ];
  },
};

export default nextConfig;
