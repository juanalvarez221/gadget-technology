import { describe, expect, it } from "vitest";
import {
  InspectorJsonContractError,
  parseInspectorJsonContract,
} from "@/modules/inspector/outputContract";
import {
  applyInspectorOutputPolicy,
  stripFalseNewContrast,
} from "@/modules/inspector/outputPolicy";
import { classifyWeakTurn } from "@/modules/inspector/evaluation";
import type { DiscoveryAssessment } from "@/modules/inspector/discovery";
import { inferConversationSlots } from "@/modules/inspector/conversationSlots";
import { products } from "@/data/products";

const emptySlots = inferConversationSlots("");

const discoveryOpen: DiscoveryAssessment = {
  phase: "recommend",
  hasNeed: true,
  hasWhy: true,
  hasBudget: true,
  budgetDeclined: false,
  hasCategory: true,
  lockedCategory: null,
  highConsideration: false,
  allowProducts: true,
  clearProductAnchors: false,
  focusedProductSlug: null,
  reason: "test",
  slots: emptySlots,
};

const discoveryMonitors: DiscoveryAssessment = {
  ...discoveryOpen,
  lockedCategory: "monitores",
  hasCategory: true,
  highConsideration: true,
  slots: {
    ...emptySlots,
    lockedCategory: "monitores",
  },
};

describe("Inspector output contract", () => {
  it("strips markdown fences and model preambles", () => {
    const parsed = parseInspectorJsonContract(
      'Sure, here is your json:\n```json\n{"content":"Hola","productIds":[]}\n```'
    );
    expect(parsed.content).toBe("Hola");
    expect(parsed.productIds).toEqual([]);
  });

  it("rejects malformed JSON so the caller can retry silently", () => {
    expect(() => parseInspectorJsonContract("not json at all")).toThrow(
      InspectorJsonContractError
    );
  });
});

describe("Inspector output policy (scenario C)", () => {
  it("drops hallucinated productIds and cleans them from the reply", () => {
    const policy = applyInspectorOutputPolicy({
      proposed: {
        content:
          "Te recomiendo producto-inventado-xyz porque rinde bien en Zoom.",
        productIds: ["producto-inventado-xyz"],
        escalate: true,
      },
      conversationBlob: "busco webcam para zoom",
      discovery: discoveryOpen,
    });
    expect(policy.productIds).not.toContain("producto-inventado-xyz");
    expect(policy.droppedSlugs).toContain("producto-inventado-xyz");
    expect(policy.content.toLowerCase()).not.toMatch(/producto-inventado-xyz/);
    expect(policy.content.length).toBeGreaterThan(10);
    expect(policy.modelEscalate).toBe(true);
  });

  it("drops off-category SKUs when category is locked to monitores", () => {
    const laptop = products.find(
      (p) => p.category === "portatiles" && !/bater/i.test(p.name)
    );
    const monitor = products.find((p) => p.category === "monitores");
    expect(laptop && monitor).toBeTruthy();

    const policy = applyInspectorOutputPolicy({
      proposed: {
        content: `Te dejo ${laptop!.slug} y ${monitor!.slug}.`,
        productIds: [laptop!.slug, monitor!.slug],
        escalate: false,
      },
      conversationBlob: "monitor 34 programacion",
      discovery: discoveryMonitors,
    });
    expect(policy.productIds).toEqual([monitor!.slug]);
    expect(policy.droppedSlugs).toContain(laptop!.slug);
  });

  it("strips “equipo nuevo” contrast even without productIds", () => {
    const content =
      "Para tu trabajo me quedo con el primero. Si prefieres un equipo nuevo, la alternativa con la 12ª generación cumple la misma capacidad y precio.";
    const cleaned = stripFalseNewContrast(content, []);
    expect(cleaned.toLowerCase()).not.toMatch(/si prefer/);
    expect(cleaned.toLowerCase()).not.toMatch(/equipo nuevo/);
    expect(cleaned.toLowerCase()).toMatch(/alternativa/);
  });

  it("does not contrast “equipo nuevo” when every suggested SKU is already new", () => {
    const newLaptops = products.filter(
      (p) =>
        p.category === "portatiles" &&
        p.condition !== "refurbished" &&
        !/bater[ií]a|cargador/i.test(p.name)
    );
    expect(newLaptops.length).toBeGreaterThanOrEqual(2);
    const [a, b] = newLaptops;
    const content =
      "Para tu trabajo me quedo con el primero. Si prefieres un equipo nuevo, la alternativa con la 12ª generación cumple la misma capacidad y precio.";
    const cleaned = stripFalseNewContrast(content, [a!.slug, b!.slug]);
    expect(cleaned.toLowerCase()).not.toMatch(/si prefer/);
    expect(cleaned.toLowerCase()).not.toMatch(/equipo nuevo/);
    expect(cleaned.toLowerCase()).toMatch(/alternativa/);

    const policy = applyInspectorOutputPolicy({
      proposed: {
        content,
        productIds: [a!.slug, b!.slug],
        escalate: false,
      },
      conversationBlob: "portátil trabajo 2 a 3 millones",
      discovery: discoveryOpen,
    });
    expect(policy.content.toLowerCase()).not.toMatch(/si prefer.*equipo nuevo/);
  });

  it("never keeps refurbished “equipo nuevo” contrast (line paused)", () => {
    const content =
      "Si prefieres un equipo nuevo, mirá la otra opción; esta es reacondicionada.";
    const cleaned = stripFalseNewContrast(content, []);
    expect(cleaned.toLowerCase()).not.toMatch(/si prefer.*equipo nuevo/);
  });
});

describe("EvaluationService classify", () => {
  it("labels hallucinated slugs", () => {
    const c = classifyWeakTurn({
      userText: "webcam",
      replyContent: "opción rara",
      weakTurnStreak: 1,
      droppedSlugs: ["fake-slug"],
    });
    expect(c.kind).toBe("hallucination");
  });

  it("labels off-category corrections for learning", () => {
    const c = classifyWeakTurn({
      userText: "no pedi ram, pedi monitor",
      replyContent: "perdón, volvamos al monitor",
      weakTurnStreak: 0,
      isCorrection: true,
      lockedCategory: "monitores",
    });
    expect(c.kind).toBe("off_category");
    expect(c.needsContext).toBe(true);
    expect(c.topicKey).toBe("stay-on-monitores");
  });

  it("labels out of stock", () => {
    const c = classifyWeakTurn({
      userText: "tienen el c920?",
      replyContent: "está agotado",
      weakTurnStreak: 1,
      productIds: [],
    });
    expect(c.kind).toBe("no_stock");
  });

  it("flags knowledge gaps on catalog misses", () => {
    const c = classifyWeakTurn({
      userText: "busco un dock thunderbolt raro",
      replyContent: "no encuentro match",
      weakTurnStreak: 1,
      allowProducts: true,
      discoveryPhase: "recommend",
      productIds: [],
    });
    expect(c.kind).toBe("no_catalog_match");
    expect(c.needsContext).toBe(true);
  });
});
