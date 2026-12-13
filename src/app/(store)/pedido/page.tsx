import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { OrderTrackingExperience } from "@/components/cart/OrderTrackingExperience";
import { SITE_NAME } from "@/lib/constants";

export const metadata: Metadata = {
  title: "Seguimiento de pedido",
  description: `Consultá el estado de tu pedido en ${SITE_NAME} y subí el comprobante de transferencia.`,
  // Página transaccional con datos de pedido: no se indexa.
  robots: { index: false, follow: false },
};

export default async function OrderTrackingPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string }>;
}) {
  const { ref } = await searchParams;
  const initialReference =
    typeof ref === "string" && /^GT-[A-Z0-9-]{4,40}$/i.test(ref.trim())
      ? ref.trim().toUpperCase()
      : "";

  return (
    <PageShell>
      <OrderTrackingExperience initialReference={initialReference} />
    </PageShell>
  );
}
