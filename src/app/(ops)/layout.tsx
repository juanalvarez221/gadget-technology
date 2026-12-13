import type { Metadata } from "next";

/**
 * Isolated operations surface: no storefront header, footer, or chatbot.
 * URLs stay `/auth/*` and `/dashboard/*` (route groups do not appear in the path).
 */
export const metadata: Metadata = {
  robots: {
    index: false,
    follow: false,
    nocache: true,
    googleBot: {
      index: false,
      follow: false,
      noimageindex: true,
      noarchive: true,
      nosnippet: true,
    },
  },
  referrer: "no-referrer",
};

export default function OpsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="ops min-h-dvh bg-[var(--ops-bg)] text-[var(--ops-text-primary)] antialiased">
      {children}
    </div>
  );
}
