import { describe, expect, it } from "vitest";
import {
  assessDiscovery,
  detectCategoryHint,
  hasNeedSignal,
} from "@/modules/inspector/discovery";
import {
  detectBudgetDeclined,
  detectCorrection,
  inferConversationSlots,
  resolveLockedCategory,
} from "@/modules/inspector/conversationSlots";
import { gatherToolsForQuery } from "@/modules/inspector/tools";
import { adviseAsInspector } from "@/lib/inspectorEngine";
import { getProductBySlug } from "@/data/products";

const MONITOR_THREAD = [
  "Monitor de 34 pulgadas panoramico",
  "Trabajo de programacion",
  "No he definido presupuesto",
].join("\n");

describe("inspector discovery — transcript monitor 34\"", () => {
  it("keeps catalog closed when only category is known", () => {
    const d = assessDiscovery("busco un portatil");
    expect(d.phase).toBe("discover");
    expect(d.allowProducts).toBe(false);
    expect(detectCategoryHint("busco un portatil")).toBe("portatiles");
  });

  it("does not treat a laptop battery as the portátiles category", () => {
    expect(detectCategoryHint("necesito una bateria de portatil thinkpad")).toBe(
      "accesorios"
    );
  });

  it("asks budget after use is clear on high-consideration categories", () => {
    const d = assessDiscovery(
      "necesito un portatil para trabajar con excel y zoom"
    );
    expect(d.hasNeed).toBe(true);
    expect(d.phase).toBe("budget");
    expect(d.allowProducts).toBe(false);
  });

  it("opens catalog when use and budget are present", () => {
    const d = assessDiscovery(
      "portatil para edicion de video en premiere, tope 7 millones"
    );
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);
    expect(d.hasBudget).toBe(true);
  });

  it("allows low-friction categories after use without budget", () => {
    const d = assessDiscovery("necesito una webcam para reuniones de zoom");
    expect(hasNeedSignal("necesito una webcam para reuniones de zoom")).toBe(
      true
    );
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);
  });

  it("locks monitores across programming + budget-declined", () => {
    const slots = inferConversationSlots(
      MONITOR_THREAD,
      "No he definido presupuesto"
    );
    expect(slots.lockedCategory).toBe("monitores");
    expect(slots.budgetDeclined).toBe(true);
    expect(slots.preferredScreenInches).toBe(34);
    expect(slots.panelHints).toContain("ultrawide");

    const d = assessDiscovery(MONITOR_THREAD, {
      latestUserText: "No he definido presupuesto",
    });
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);
    expect(d.budgetDeclined).toBe(true);
    expect(d.lockedCategory).toBe("monitores");
  });

  it("treats correction as recommend on monitors and clears anchors", () => {
    const correction =
      "Pero no te solicite ram, o cpu, si no un monitor";
    expect(detectCorrection(correction).isCorrection).toBe(true);
    expect(detectCorrection(correction).correctedCategory).toBe("monitores");
    expect(resolveLockedCategory(MONITOR_THREAD, correction)).toBe("monitores");

    const d = assessDiscovery(`${MONITOR_THREAD}\n${correction}`, {
      latestUserText: correction,
      lastProductIds: ["alguna-ram-falsa", "cpu-falsa"],
    });
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);
    expect(d.clearProductAnchors).toBe(true);
    expect(d.lockedCategory).toBe("monitores");
  });

  it("does not inject products into the tool bundle during discover", () => {
    const bundle = gatherToolsForQuery("busco un portatil", [], {
      conversationBlob: "busco un portatil",
    });
    expect(bundle.discovery.allowProducts).toBe(false);
    expect(bundle.products).toHaveLength(0);
  });

  it("injects monitors (not RAM/CPU) when budget is declined", () => {
    const bundle = gatherToolsForQuery("No he definido presupuesto", [], {
      conversationBlob: MONITOR_THREAD,
      latestUserText: "No he definido presupuesto",
    });
    expect(bundle.discovery.allowProducts).toBe(true);
    expect(bundle.products.length).toBeGreaterThan(0);
    for (const row of bundle.products) {
      const product = getProductBySlug(row.slug);
      expect(product?.category).toBe("monitores");
    }
  });

  it("injects real laptops for study + 2M COP (never empty catalog)", () => {
    const blob = [
      "Hola busco un portatil para estudiar",
      "Yo uso word, abro reuniones, uso excel, y mas adelante usare programas para programar y desarrollar software",
      "tengo 2 millones",
    ].join("\n");
    const d = assessDiscovery(blob);
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);

    const bundle = gatherToolsForQuery("tengo 2 millones", [], {
      conversationBlob: blob,
    });
    expect(bundle.products.length).toBeGreaterThan(0);
    expect(bundle.products.every((p) => p.slug.length > 0)).toBe(true);
  });
});

describe("inspector engine — no off-topic on budget decline", () => {
  it("detects budget declined phrases", () => {
    expect(detectBudgetDeclined("No he definido presupuesto")).toBe(true);
    expect(detectBudgetDeclined("mostrame opciones")).toBe(true);
  });

  it("keeps monitors when visitor declines budget (motor local)", () => {
    const reply = adviseAsInspector("No he definido presupuesto", {
      recentUserTexts: [
        "Monitor de 34 pulgadas panoramico",
        "Trabajo de programacion",
      ],
    });
    expect(reply.content.toLowerCase()).not.toMatch(
      /interpret[eé].*cat[aá]logo/
    );
    const ids = reply.productIds ?? [];
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) {
      const product = getProductBySlug(id);
      expect(product?.category).toBe("monitores");
    }
  });

  it("realigns to monitors after correction (motor local)", () => {
    const reply = adviseAsInspector(
      "Pero no te solicite ram, o cpu, si no un monitor",
      {
        recentUserTexts: [
          "Monitor de 34 pulgadas panoramico",
          "Trabajo de programacion",
          "No he definido presupuesto",
        ],
        lastProductIds: [],
      }
    );
    const ids = reply.productIds ?? [];
    for (const id of ids) {
      const product = getProductBySlug(id);
      expect(product?.category).toBe("monitores");
    }
    expect(reply.content.toLowerCase()).toMatch(/monitor/);
  });
});

describe("inspector discovery — recambio específico", () => {
  const query = "hola busco Cargador para monitor Janus, 12V / 2.5A";

  it("locks accesorios, not monitores", () => {
    expect(detectCategoryHint(query)).toBe("accesorios");
    expect(resolveLockedCategory(query, query)).toBe("accesorios");
  });

  it("opens catalog with the matching Janus charger, not pads", () => {
    const d = assessDiscovery(query, { latestUserText: query });
    expect(d.phase).toBe("recommend");
    expect(d.allowProducts).toBe(true);

    const bundle = gatherToolsForQuery(query, [], {
      conversationBlob: query,
      latestUserText: query,
    });
    expect(bundle.products.map((p) => p.slug)).toContain(
      "cargador-monitor-janus-original"
    );
    expect(bundle.products.every((p) => !/pad|mouse/i.test(p.slug))).toBe(true);
    expect(bundle.assortmentMiss).toBe(false);
  });

  it("flags an assortment miss when voltage cannot be served", () => {
    const miss = "busco Cargador para monitor Philips, 24V / 3A";
    const bundle = gatherToolsForQuery(miss, [], {
      conversationBlob: miss,
      latestUserText: miss,
    });
    expect(bundle.products).toHaveLength(0);
    expect(bundle.assortmentMiss).toBe(true);
  });
});
