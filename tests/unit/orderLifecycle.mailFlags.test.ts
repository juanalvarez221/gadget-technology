import { describe, expect, it } from "vitest";
import {
  getOrderStatusCopy,
  normalizeOrderStatus,
} from "@/modules/commerce/orderLifecycle";

describe("orderLifecycle email flags", () => {
  it("does not email on pending payment", () => {
    expect(getOrderStatusCopy("pending_payment").notifyCustomer).toBe(false);
  });

  it("emails confirmed through delivered and attaches survey on delivered", () => {
    for (const status of ["confirmed", "preparing", "shipped", "delivered"] as const) {
      expect(getOrderStatusCopy(status).notifyCustomer).toBe(true);
    }
    expect(getOrderStatusCopy("delivered").sendSurvey).toBe(true);
    expect(getOrderStatusCopy(normalizeOrderStatus("fulfilled")).sendSurvey).toBe(
      true
    );
  });
});
