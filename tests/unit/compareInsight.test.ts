import { describe, expect, it } from "vitest";
import { products } from "@/data/products";
import {
  buildCompareRows,
  pickBestForContext,
  pickBudgetOption,
} from "@/lib/compareInsight";

describe("compareInsight", () => {
  it("builds comparison rows for 2+ products", () => {
    const sample = products.slice(0, 2);
    const rows = buildCompareRows(sample);
    expect(rows.length).toBeGreaterThan(0);
    expect(Object.keys(rows[0]!.values)).toHaveLength(2);
  });

  it("picks a budget option among candidates", () => {
    const sample = products.filter((p) => p.category === "portatiles").slice(0, 4);
    const budget = pickBudgetOption(sample);
    expect(budget).toBeTruthy();
    expect(sample.some((p) => p.slug === budget!.slug)).toBe(true);
  });

  it("picks best for gaming context without leaving the set", () => {
    const sample = products.filter((p) => p.category === "portatiles").slice(0, 4);
    const best = pickBestForContext(sample, {
      uso: "gaming",
      presupuesto: "5 millones",
      prioridad: "rendimiento",
    });
    expect(best).toBeTruthy();
    expect(sample.some((p) => p.slug === best!.slug)).toBe(true);
  });
});
