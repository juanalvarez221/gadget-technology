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
      items: [
        {
          name: 'Laptop <script>x</script>',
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
    expect(html).toContain("&lt;script&gt;");
    expect(html).not.toContain("<script>x</script>");
    expect(html).toContain("Contar experiencia");
    expect(text).toContain("Ana");
    expect(text).toContain("https://example.com/encuesta/abc");
  });
});
