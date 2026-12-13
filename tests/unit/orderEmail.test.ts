import { describe, expect, it } from "vitest";
import { renderOrderStatusEmail } from "@/modules/mail/templates/orderEmail";

describe("order email template", () => {
  it("renders html and text without leaking raw angle brackets from names", () => {
    const { html, text } = renderOrderStatusEmail({
      brandName: "Gadget Technology",
      siteUrl: "https://example.com",
      customerFirstName: "Ana",
      reference: "GT-TEST",
      headline: "Pedido confirmado",
      intro: "Ya quedó registrado.",
      statusLabel: "Confirmado",
      journey: [
        { key: "confirmed", label: "Confirmado", state: "current" },
        { key: "preparing", label: "Preparando", state: "upcoming" },
        { key: "shipped", label: "En camino", state: "upcoming" },
        { key: "delivered", label: "Entregado", state: "upcoming" },
      ],
      items: [
        {
          name: "Laptop <script>x</script>",
          quantity: 1,
          unitPriceLabel: "$1.000.000",
          lineTotalLabel: "$1.000.000",
        },
      ],
      subtotalLabel: "$1.000.000",
      paymentLabel: "Contraentrega",
      shippingLines: ["Ana Pérez", "Calle 1", "Bogotá, Cundinamarca"],
      supportHint: "Si necesitás algo, respondé este correo.",
      surveyUrl: "https://example.com/encuesta/abc",
    });

    expect(html).toContain("Pedido confirmado");
    expect(html).toContain("GT-TEST");
    expect(html).toContain("#080809");
    expect(html).toContain("#FF7800");
    expect(html).toContain("Confirmado");
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>x</script>");
    expect(html).toContain("Contar experiencia");
    expect(text).toContain("Ana");
    expect(text).toContain("https://example.com/encuesta/abc");
    expect(text).toContain("[>] Confirmado");
  });
});
