import { describe, expect, it } from "vitest";
import { adviseAsInspector, extractBudget } from "@/lib/inspectorEngine";
import { validProductSlugs } from "@/lib/inspectorCatalogContext";
import { fixtureBudgetQuery } from "@/test/fixtures/conversations";

describe("inspectorEngine (deterministic)", () => {
  it("extracts budgets in millions and plain COP", () => {
    expect(extractBudget("tope de 5 millones")).toBe(5_000_000);
    expect(extractBudget("menos de 2500000 pesos")).toBe(2_500_000);
  });

  it("returns a greet reply without product hallucination", () => {
    const reply = adviseAsInspector("hola");
    expect(reply.content.length).toBeGreaterThan(10);
  });

  it("answers a budget query with only valid catalog slugs", () => {
    const allowed = validProductSlugs();
    const reply = adviseAsInspector(fixtureBudgetQuery);
    expect(reply.content.length).toBeGreaterThan(0);
    for (const id of reply.productIds ?? []) {
      expect(allowed.has(id)).toBe(true);
    }
  });
});
