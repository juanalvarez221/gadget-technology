import { describe, expect, it } from "vitest";
import {
  InspectorJsonContractError,
  parseInspectorJsonContract,
} from "@/modules/inspector/outputContract";
import { applyInspectorOutputPolicy } from "@/modules/inspector/outputPolicy";
import { classifyWeakTurn } from "@/modules/inspector/evaluation";
import type { DiscoveryAssessment } from "@/modules/inspector/discovery";

const discoveryOpen: DiscoveryAssessment = {
  phase: "recommend",
  hasNeed: true,
  hasWhy: true,
  hasBudget: true,
  hasCategory: true,
  highConsideration: false,
  allowProducts: true,
  reason: "test",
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
