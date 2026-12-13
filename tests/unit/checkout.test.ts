import { describe, expect, it } from "vitest";
import {
  EMPTY_CHECKOUT,
  isValidEmail,
  isValidPhone,
  validateContact,
  validateDelivery,
} from "@/lib/checkout";
import { cartSubtotal, fixtureCartLines } from "@/test/fixtures/cart";
import { buildWompiCheckoutUrl } from "@/lib/wompi";

describe("checkout validation", () => {
  it("validates email and phone helpers", () => {
    expect(isValidEmail("a@b.co")).toBe(true);
    expect(isValidEmail("nope")).toBe(false);
    expect(isValidPhone("3001234567")).toBe(true);
    expect(isValidPhone("12")).toBe(false);
  });

  it("requires contact and delivery fields", () => {
    expect(Object.keys(validateContact(EMPTY_CHECKOUT)).length).toBeGreaterThan(0);
    expect(Object.keys(validateDelivery(EMPTY_CHECKOUT)).length).toBeGreaterThan(0);
    const okContact = validateContact({
      ...EMPTY_CHECKOUT,
      document: "1234567890",
      firstName: "Ana",
      lastName: "Pérez",
      phone: "3001234567",
      email: "ana@example.com",
    });
    expect(okContact).toEqual({});
    expect(validateContact({ ...EMPTY_CHECKOUT, firstName: "Ana" }).document).toBe(
      "Cédula inválida"
    );
  });

  it("computes cart subtotal as integer COP", () => {
    const subtotal = cartSubtotal(fixtureCartLines);
    expect(subtotal).toBe(5_480_000);
    expect(Number.isInteger(subtotal)).toBe(true);
  });

  it("does not build a Wompi URL without a public key", () => {
    expect(
      buildWompiCheckoutUrl({
        publicKey: "",
        currency: "COP",
        amountInCents: 100_000,
        reference: "test-ref",
        signature: "signature",
        redirectUrl: "http://localhost/checkout",
        customerEmail: "a@b.co",
      })
    ).toBeNull();
  });
});
