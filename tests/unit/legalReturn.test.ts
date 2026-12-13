import { describe, expect, it } from "vitest";
import {
  isLegalPath,
  labelForLegalReturn,
} from "@/lib/legalReturn";

describe("legalReturn", () => {
  it("detects legal paths", () => {
    expect(isLegalPath("/legal/datos")).toBe(true);
    expect(isLegalPath("/legal/pedidos")).toBe(true);
    expect(isLegalPath("/catalog")).toBe(false);
    expect(isLegalPath("/")).toBe(false);
  });

  it("labels return targets", () => {
    expect(labelForLegalReturn("/")).toBe("Volver al inicio");
    expect(labelForLegalReturn("/catalog?q=ipad")).toBe("Volver al catálogo");
    expect(labelForLegalReturn("/product/foo")).toBe("Volver al producto");
    expect(labelForLegalReturn("/checkout")).toBe("Volver al checkout");
    expect(labelForLegalReturn("/advisor")).toBe("Volver a la asesoría");
    expect(labelForLegalReturn("/contacto")).toBe("Volver a contacto");
    expect(labelForLegalReturn("/unknown-route")).toBe("Volver a donde estabas");
  });
});
