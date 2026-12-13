import { describe, expect, it } from "vitest";
import {
  COD_COVERAGE_HINT,
  isCodEligibleLocation,
  normalizePlaceName,
} from "@/lib/commerce/codCoverage";
import { parseCreateOrderBody } from "@/modules/commerce/validation";

describe("codCoverage", () => {
  it("normalizes accents and case", () => {
    expect(normalizePlaceName("Itagüí")).toBe("itagui");
    expect(normalizePlaceName("  Medellín  ")).toBe("medellin");
  });

  it("allows Valle de Aburrá municipalities in Antioquia", () => {
    for (const city of [
      "Medellín",
      "Itagüí",
      "Envigado",
      "Bello",
      "Sabaneta",
      "Caldas",
      "Copacabana",
    ]) {
      expect(
        isCodEligibleLocation({
          countryCode: "CO",
          region: "Antioquia",
          city,
        })
      ).toBe(true);
    }
  });

  it("rejects other Colombian cities", () => {
    expect(
      isCodEligibleLocation({
        countryCode: "CO",
        region: "Antioquia",
        city: "Rionegro",
      })
    ).toBe(false);
    expect(
      isCodEligibleLocation({
        countryCode: "CO",
        region: "Cundinamarca",
        city: "Bogotá",
      })
    ).toBe(false);
    expect(
      isCodEligibleLocation({
        countryCode: "CO",
        region: "Antioquia",
        city: "La Estrella",
      })
    ).toBe(false);
  });

  it("rejects non-Colombia or wrong department even with matching city name", () => {
    expect(
      isCodEligibleLocation({
        countryCode: "VE",
        region: "Antioquia",
        city: "Medellín",
      })
    ).toBe(false);
    expect(
      isCodEligibleLocation({
        countryCode: "CO",
        region: "Caldas",
        city: "Caldas",
      })
    ).toBe(false);
  });
});

describe("parseCreateOrderBody COD guard", () => {
  const base = {
    items: [{ slug: "mouse-g203", quantity: 1 }],
    customer: {
      document: "1234567890",
      firstName: "Ana",
      lastName: "Pérez",
      email: "ana@example.com",
      phone: "3001234567",
      dial: "+57",
    },
    shipping: {
      countryCode: "CO",
      region: "Cundinamarca",
      city: "Bogotá",
      address: "Calle 1 # 2-3",
    },
  };

  it("blocks COD outside Valle de Aburrá", () => {
    const result = parseCreateOrderBody({ ...base, paymentMethod: "cod" });
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toBe(COD_COVERAGE_HINT);
  });

  it("allows COD in Medellín", () => {
    const result = parseCreateOrderBody({
      ...base,
      shipping: {
        ...base.shipping,
        region: "Antioquia",
        city: "Medellín",
      },
      paymentMethod: "cod",
    });
    expect(result.ok).toBe(true);
  });

  it("allows manual payment nationwide", () => {
    const result = parseCreateOrderBody({
      ...base,
      shipping: {
        ...base.shipping,
        region: "Cundinamarca",
        city: "Bogotá",
      },
      paymentMethod: "manual",
    });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value.paymentMethod).toBe("manual");
  });

  it("allows Wompi anywhere with valid address", () => {
    const result = parseCreateOrderBody({
      ...base,
      paymentMethod: "wompi",
    });
    expect(result.ok).toBe(true);
  });
});
