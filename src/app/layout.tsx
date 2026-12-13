import type { Metadata, Viewport } from "next";
import { Syne, Inter, JetBrains_Mono } from "next/font/google";
import { MotionProvider } from "@/components/providers/MotionProvider";
import { ToastProvider } from "@/components/providers/ToastProvider";
import { SITE_NAME } from "@/lib/constants";
import {
  DEFAULT_OG_IMAGE,
  BUSINESS_CITY,
  BUSINESS_COUNTRY_NAME,
  BUSINESS_LOCALE,
  BUSINESS_SEO_DESCRIPTION,
  BUSINESS_SEO_TITLE,
  getSiteOrigin,
} from "@/lib/seo";
import "./globals.css";

const syne = Syne({
  variable: "--font-syne",
  subsets: ["latin"],
  weight: ["700", "800"],
});

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains",
  subsets: ["latin"],
  weight: ["500", "600", "700"],
});

const DEFAULT_TITLE = BUSINESS_SEO_TITLE;

export const metadata: Metadata = {
  metadataBase: new URL(getSiteOrigin()),
  title: {
    default: DEFAULT_TITLE,
    template: `%s | ${SITE_NAME}`,
  },
  description: BUSINESS_SEO_DESCRIPTION,
  applicationName: SITE_NAME,
  category: "technology",
  keywords: [
    "tienda de tecnología Medellín",
    "portátiles Medellín",
    "comprar portátil Medellín",
    "laptops Medellín",
    "tablets Medellín",
    "monitores Medellín",
    "periféricos Medellín",
    "tecnología contraentrega Medellín",
    "portátiles Colombia envío",
    `tecnología ${BUSINESS_COUNTRY_NAME}`,
    SITE_NAME,
  ],
  authors: [{ name: SITE_NAME }],
  creator: SITE_NAME,
  publisher: SITE_NAME,
  formatDetection: {
    telephone: true,
    email: false,
    address: true,
  },
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: SITE_NAME,
    locale: "es_CO",
    url: "/",
    title: DEFAULT_TITLE,
    description: BUSINESS_SEO_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE],
  },
  twitter: {
    card: "summary_large_image",
    title: DEFAULT_TITLE,
    description: BUSINESS_SEO_DESCRIPTION,
    images: [DEFAULT_OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  other: {
    "geo.region": "CO-ANT",
    "geo.placename": BUSINESS_CITY,
  },
  ...(process.env.GOOGLE_SITE_VERIFICATION?.trim()
    ? { verification: { google: process.env.GOOGLE_SITE_VERIFICATION.trim() } }
    : {}),
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#080809",
  /** Keep chat composer above the soft keyboard on mobile. */
  interactiveWidget: "resizes-content",
};

/**
 * Root shell: fonts and global providers only.
 * Storefront chrome lives in `(store)/layout`; ops chrome in `(ops)/layout`.
 */
export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang={BUSINESS_LOCALE}
      data-scroll-behavior="smooth"
      className={`${syne.variable} ${inter.variable} ${jetbrainsMono.variable} dark antialiased`}
    >
      <body className="min-h-dvh bg-background text-foreground">
        <MotionProvider>
          {children}
          <ToastProvider />
        </MotionProvider>
      </body>
    </html>
  );
}
