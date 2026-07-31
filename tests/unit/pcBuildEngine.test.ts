import { describe, expect, it } from "vitest";
import {
  buildTotal,
  filledSlotsCount,
  partsForSlot,
  suggestFullBuild,
} from "@/lib/pcBuildEngine";
import { products } from "@/data/products";

describe("pcBuildEngine", () => {
  it("lists parts for a known slot from the catalog", () => {
    const gpus = partsForSlot("gpu", products);
    expect(Array.isArray(gpus)).toBe(true);
  });

  it("suggests a full build under a budget and totals integer COP", () => {
    const selection = suggestFullBuild({
      scenarioId: "play",
      budgetTier: "balanced",
      catalog: products,
    });
    expect(filledSlotsCount(selection)).toBeGreaterThan(0);
    const total = buildTotal(selection, products);
    expect(Number.isInteger(total)).toBe(true);
    expect(total).toBeGreaterThanOrEqual(0);
  });
});
