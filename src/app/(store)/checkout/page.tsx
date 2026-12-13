import type { Metadata } from "next";
import { PageShell } from "@/components/shared/PageShell";
import { CheckoutExperience } from "@/components/cart/CheckoutExperience";
import { SITE_NAME } from "@/lib/constants";
import { hasWompiCheckoutCredentials } from "@/lib/env.server";

export const metadata: Metadata = {
  title: "Checkout",
  description: `Confirmá contacto, entrega y pago. Checkout guiado de ${SITE_NAME}: el producto correcto, listo para cerrar.`,
  // Transactional page: no crawl value and it can carry cart state in the URL.
  robots: { index: false, follow: false },
};

export default function CheckoutPage() {
  const wompiEnabled = hasWompiCheckoutCredentials();

  return (
    <PageShell>
      <CheckoutExperience wompiEnabled={wompiEnabled} />
    </PageShell>
  );
}
