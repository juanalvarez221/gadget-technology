import { describe, expect, it } from "vitest";
import {
  extractComplementBasePhrase,
  resolveComparePair,
  resolveProductPhrase,
  splitComparePhrase,
} from "@/modules/inspector/focusedProduct";
import { routeInspectorQuery } from "@/modules/inspector/router";

describe("splitComparePhrase", () => {
  it("separates both sides and drops the trailing use", () => {
    expect(splitComparePhrase("comparar logitech c920 vs brio 4k para reuniones de zoom")).toEqual([
      "logitech c920",
      "brio 4k",
    ]);
    expect(splitComparePhrase("cual es mejor la c270 o la brio 4k")).toEqual(["la c270", "la brio 4k"]);
  });

  it("returns null without an explicit pair", () => {
    expect(splitComparePhrase("comparar portatiles")).toBeNull();
    expect(splitComparePhrase("busco una webcam")).toBeNull();
  });
});

describe("resolveComparePair", () => {
  it("resolves each side to a different product, never two variants of one side", () => {
    const pair = resolveComparePair("comparar logitech c920 vs brio 4k");
    expect(pair).not.toBeNull();
    const [a, b] = pair!;
    expect(a.slug).toMatch(/c920/);
    expect(b.slug).toMatch(/brio-4k/);
  });

  it("does not invent a product for a model the store does not sell", () => {
    expect(resolveProductPhrase("razer kiyo pro ultra")).toBeNull();
    expect(resolveComparePair("comparar logitech c270 vs razer kiyo pro ultra")).toBeNull();
  });
});

describe("extractComplementBasePhrase", () => {
  it("finds the base product of a combo request", () => {
    expect(
      extractComplementBasePhrase("que combo va bien con la logitech brio 4k para reuniones")
    ).toBe("logitech brio 4k");
    expect(extractComplementBasePhrase("hola")).toBeNull();
  });
});

describe("routeInspectorQuery", () => {
  it("never short-circuits a comparison or combo into a single product sheet", () => {
    expect(routeInspectorQuery("comparar logitech c920 vs brio 4k").intent).toBe("compare");
    expect(routeInspectorQuery("que combo va bien con la logitech c920").intent).toBe("complement");
  });
});
