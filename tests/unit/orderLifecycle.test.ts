import { describe, expect, it } from "vitest";
import {
  CUSTOMER_JOURNEY,
  getOrderStatusCopy,
  nextFulfillmentStatus,
  normalizeOrderStatus,
  orderCountsAsRevenue,
} from "@/modules/commerce/orderLifecycle";

describe("orderLifecycle", () => {
  it("exposes the customer journey in order", () => {
    expect(CUSTOMER_JOURNEY).toEqual([
      "confirmed",
      "preparing",
      "shipped",
      "delivered",
    ]);
  });

  it("normalizes legacy statuses", () => {
    expect(normalizeOrderStatus("paid")).toBe("confirmed");
    expect(normalizeOrderStatus("fulfilled")).toBe("delivered");
  });

  it("advances fulfillment steps", () => {
    expect(nextFulfillmentStatus("confirmed")).toBe("preparing");
    expect(nextFulfillmentStatus("preparing")).toBe("shipped");
    expect(nextFulfillmentStatus("shipped")).toBe("delivered");
    expect(nextFulfillmentStatus("delivered")).toBeNull();
  });

  it("flags delivered for the post-sale survey", () => {
    expect(getOrderStatusCopy("delivered").sendSurvey).toBe(true);
    expect(getOrderStatusCopy("shipped").sendSurvey).toBe(false);
  });

  it("keeps cordial customer copy short", () => {
    for (const status of CUSTOMER_JOURNEY) {
      const copy = getOrderStatusCopy(status);
      expect(copy.headline.length).toBeGreaterThan(0);
      expect(copy.body.split(".").length).toBeLessThanOrEqual(3);
      expect(copy.notifyCustomer).toBe(true);
    }
  });

  it("counts journey statuses as revenue", () => {
    expect(orderCountsAsRevenue("confirmed")).toBe(true);
    expect(orderCountsAsRevenue("shipped")).toBe(true);
    expect(orderCountsAsRevenue("pending_payment")).toBe(false);
    expect(orderCountsAsRevenue("cancelled")).toBe(false);
  });
});
