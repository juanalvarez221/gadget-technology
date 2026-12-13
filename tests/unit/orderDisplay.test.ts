import { describe, expect, it } from "vitest";
import { getOrderPresentation } from "@/modules/commerce/orderDisplay";

describe("order presentation", () => {
  it("distinguishes COD confirmed from Wompi paid", () => {
    const cod = getOrderPresentation("confirmed", { method: "cod" });
    const wompi = getOrderPresentation("confirmed", {
      method: "wompi",
      providerStatus: "approved",
    });

    expect(cod.primaryLabel).toContain("contraentrega");
    expect(cod.moneyKind).toBe("cod_collect");
    expect(wompi.primaryLabel.toLowerCase()).toContain("wompi");
    expect(wompi.moneyKind).toBe("online_paid");
    expect(cod.primaryLabel).not.toBe(wompi.primaryLabel);
  });

  it("labels Wompi pending payment clearly", () => {
    const pending = getOrderPresentation("pending_payment", {
      method: "wompi",
    });
    expect(pending.primaryLabel.toLowerCase()).toContain("wompi");
    expect(pending.moneyKind).toBe("online_pending");
    expect(pending.checkoutTitle.toLowerCase()).toContain("wompi");
  });

  it("labels manual proof review", () => {
    const review = getOrderPresentation("pending_payment", {
      method: "manual",
      proofUrl: "/payment-proofs/x.jpg",
    });
    expect(review.primaryLabel.toLowerCase()).toContain("comprobante");
    expect(review.moneyKind).toBe("manual_review");
  });
});
