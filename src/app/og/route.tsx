import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/constants";
import { SHIPPING_FEES_COP } from "@/lib/commerce/shipping";

const size = { width: 1200, height: 630 };

const ORANGE = "#FF7800";

function cop(value: number): string {
  return `$${value.toLocaleString("es-CO")}`;
}

/**
 * Vista previa al compartir (WhatsApp, Facebook, X, LinkedIn): GET /og.
 * Ruta explícita (no opengraph-image) porque cada página que define su propio
 * `openGraph` reemplaza el del layout y perdería la imagen heredada.
 */
export function GET() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "linear-gradient(135deg, #080809 0%, #141417 60%, #1f1207 100%)",
          color: "#ffffff",
          padding: "64px 72px",
          fontFamily: "sans-serif",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 18 }}>
          <div
            style={{
              width: 18,
              height: 56,
              background: ORANGE,
              borderRadius: 4,
            }}
          />
          <div style={{ fontSize: 44, fontWeight: 800, letterSpacing: -1 }}>
            {SITE_NAME}
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ fontSize: 72, fontWeight: 800, lineHeight: 1.05, letterSpacing: -2 }}>
            Portátiles y tecnología en Medellín
          </div>
          <div style={{ fontSize: 32, color: "#d4d4d8", lineHeight: 1.3 }}>
            Equipos nuevos con garantía y asesoría experta para elegir bien.
          </div>
        </div>

        <div style={{ display: "flex", gap: 16, fontSize: 26 }}>
          {[
            `Envío nacional ${cop(SHIPPING_FEES_COP.national)}`,
            "Contraentrega Valle de Aburrá",
            "CC Monterrey · Local 247",
          ].map((label) => (
            <div
              key={label}
              style={{
                display: "flex",
                border: `2px solid ${ORANGE}`,
                color: "#ffffff",
                borderRadius: 999,
                padding: "10px 22px",
              }}
            >
              {label}
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
      headers: {
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    }
  );
}
