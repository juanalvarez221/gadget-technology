import { describe, expect, it } from "vitest";
import {
  couponHref,
  couponStatus,
  normalizeCouponCode,
  quoteCoupon,
  type CouponRow,
  type CouponRule,
} from "@/lib/coupons/couponQuote";

const base: CouponRule = {
  kind: "percent_off",
  percentOff: 10,
  amountOffCop: null,
  maxDiscountCop: null,
  minSubtotalCop: 0,
  startsAt: null,
  endsAt: null,
  active: true,
  maxRedemptions: null,
  redeemedCount: 0,
};

describe("quoteCoupon", () => {
  it("applies a percent only to the product subtotal", () => {
    const result = quoteCoupon({ ...base, percentOff: 10 }, 100_000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quote.discountCop).toBe(10_000);
    expect(result.quote.payableCop).toBe(90_000);
    expect(result.quote.freeShipping).toBe(false);
  });

  it("caps a percent discount", () => {
    const result = quoteCoupon(
      { ...base, percentOff: 50, maxDiscountCop: 5_000 },
      40_000
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quote.discountCop).toBe(5_000);
  });

  it("never discounts more than the merchandise", () => {
    const result = quoteCoupon(
      {
        ...base,
        kind: "amount_off",
        percentOff: null,
        amountOffCop: 80_000,
      },
      50_000
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quote.discountCop).toBe(50_000);
    expect(result.quote.payableCop).toBe(0);
  });

  it("does not markdown products for free shipping", () => {
    const result = quoteCoupon(
      {
        ...base,
        kind: "free_shipping",
        percentOff: null,
      },
      120_000
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quote.discountCop).toBe(0);
    expect(result.quote.payableCop).toBe(120_000);
    expect(result.quote.freeShipping).toBe(true);
  });

  it("rejects below the minimum purchase", () => {
    const result = quoteCoupon({ ...base, minSubtotalCop: 200_000 }, 50_000);
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("min_subtotal");
  });

  it("rejects expired coupons", () => {
    const result = quoteCoupon(
      { ...base, endsAt: "2020-01-01T00:00:00.000Z" },
      50_000,
      new Date("2026-10-01T00:00:00.000Z")
    );
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.reason).toBe("expired");
  });

  it("normalizes codes", () => {
    expect(normalizeCouponCode("  verano-10 ")).toBe("VERANO-10");
  });
});

describe("couponStatus", () => {
  const row: Pick<CouponRow, "active" | "startsAt" | "endsAt"> = {
    active: true,
    startsAt: null,
    endsAt: null,
  };
  const now = Date.parse("2026-10-01T12:00:00.000Z");

  it("marks paused, scheduled and expired windows", () => {
    expect(couponStatus({ ...row, active: false }, now)).toBe("pausado");
    expect(
      couponStatus({ ...row, startsAt: "2026-12-01T00:00:00.000Z" }, now)
    ).toBe("programado");
    expect(
      couponStatus({ ...row, endsAt: "2026-01-01T00:00:00.000Z" }, now)
    ).toBe("vencido");
    expect(couponStatus(row, now)).toBe("activo");
  });

  it("builds the admin detail href", () => {
    expect(couponHref("VERANO10")).toBe("/dashboard/coupons/VERANO10");
  });
});
