import type { Metadata } from "next";
import { SITE_NAME } from "@/lib/constants";

const DESCRIPTION = `Compará hasta 3 equipos de ${SITE_NAME} lado a lado: precio en COP, specs reales, para quién sirve y para quién no.`;

export const metadata: Metadata = {
  title: "Comparador",
  description: DESCRIPTION,
  alternates: { canonical: "/compare" },
  openGraph: {
    title: `Comparador | ${SITE_NAME}`,
    description: DESCRIPTION,
    url: "/compare",
  },
};

export default function CompareLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
