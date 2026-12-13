import { describe, expect, it } from "vitest";
import {
  appendHandoffNudge,
  evaluateHandoff,
  isWeakAdvisorTurn,
  REPEATED_MISS_THRESHOLD,
} from "@/modules/inspector/handoffPolicy";

describe("handoffPolicy", () => {
  it("escalates when the user asks for a human / WhatsApp", () => {
    const d = evaluateHandoff({
      userText: "Quiero hablar con un humano por WhatsApp",
      replyContent: "Claro.",
      source: "deterministic",
      productIds: [],
    });
    expect(d.escalate).toBe(true);
    expect(d.reason).toBe("human_requested");
  });

  it("escalates warranty / refund disputes", () => {
    const d = evaluateHandoff({
      userText: "Quiero un reembolso, la garantía no cubrió",
      replyContent: "...",
      source: "openai",
    });
    expect(d.escalate).toBe(true);
    expect(d.reason).toBe("policy_dispute");
  });

  it("ignores model escalate when the catalog already had candidates", () => {
    const d = evaluateHandoff({
      userText: "Busco un portátil para estudiar, tengo 2 millones",
      replyContent: "No lo tengo claro.",
      source: "openai",
      modelEscalate: true,
      productIds: [],
      allowProducts: true,
      catalogCandidateCount: 5,
    });
    expect(d.escalate).toBe(false);
  });

  it("escalates model escalate only when the catalog pool is empty", () => {
    const d = evaluateHandoff({
      userText: "Busco algo raro fuera de catálogo",
      replyContent: "No lo tengo claro.",
      source: "openai",
      modelEscalate: true,
      productIds: [],
      allowProducts: true,
      catalogCandidateCount: 0,
    });
    expect(d.escalate).toBe(true);
    expect(d.reason).toBe("model_escalate");
  });

  it("does not escalate after two clarifying turns", () => {
    const d = evaluateHandoff({
      userText: "mmm no",
      replyContent: "Necesito más info.",
      source: "fallback",
      productIds: [],
      weakTurnStreak: 2,
      allowProducts: true,
      catalogCandidateCount: 0,
    });
    expect(d.escalate).toBe(false);
  });

  it("escalates after repeated weak recommend turns", () => {
    const d = evaluateHandoff({
      userText: "no me está resolviendo",
      replyContent: "Necesito más info.",
      source: "fallback",
      productIds: [],
      weakTurnStreak: REPEATED_MISS_THRESHOLD,
      allowProducts: true,
      catalogCandidateCount: 0,
    });
    // Frustration fires first if pattern matches; otherwise repeated_miss
    expect(d.escalate).toBe(true);
  });

  it("does not treat laptop 'trabajo' as out of scope", () => {
    const d = evaluateHandoff({
      userText: "Necesito un portátil para trabajo con Excel",
      replyContent: "¿Cuál es tu presupuesto?",
      source: "openai",
      productIds: [],
      allowProducts: false,
    });
    expect(d.escalate).toBe(false);
  });

  it("ignores model escalate when the reply already has catalog products", () => {
    const d = evaluateHandoff({
      userText: "Busco un mouse gamer",
      replyContent: "Estas opciones...",
      source: "groq",
      productIds: ["logitech-g203"],
      modelEscalate: true,
    });
    expect(d.escalate).toBe(false);
  });

  it("does not escalate a normal product reply", () => {
    const d = evaluateHandoff({
      userText: "Busco un mouse gamer",
      replyContent: "Estas opciones...",
      source: "deterministic",
      productIds: ["logitech-g203"],
    });
    expect(d.escalate).toBe(false);
  });

  it("does not escalate laptop WhatsApp Web use cases", () => {
    const d = evaluateHandoff({
      userText: "Necesito un portátil para WhatsApp Web y Zoom",
      replyContent: "Opciones…",
      source: "deterministic",
      productIds: ["some-laptop"],
    });
    expect(d.escalate).toBe(false);
  });

  it("appends WhatsApp nudge once", () => {
    const once = appendHandoffNudge("Respuesta base.", "Pediste hablar con una persona");
    expect(once).toMatch(/WhatsApp/i);
    const twice = appendHandoffNudge(once, "x");
    expect(twice).toBe(once);
  });

  it("does not count discover/budget turns as weak", () => {
    expect(
      isWeakAdvisorTurn({
        source: "openai",
        content: "¿Cuál es tu presupuesto?",
        productIds: [],
        allowProducts: false,
        discoveryPhase: "budget",
      })
    ).toBe(false);
  });

  it("classifies weak recommend turns", () => {
    expect(
      isWeakAdvisorTurn({
        source: "fallback",
        content: "Necesito más información",
        productIds: [],
        allowProducts: true,
        discoveryPhase: "recommend",
      })
    ).toBe(true);
    expect(
      isWeakAdvisorTurn({
        source: "deterministic",
        content: "Hola. Soy el Inspector",
        productIds: [],
      })
    ).toBe(false);
  });

  it("escalates refurbished / 2da requests to WhatsApp while the line is paused", () => {
    const d = evaluateHandoff({
      userText: "Busco un portátil de segunda o reacondicionado",
      replyContent: "...",
      source: "deterministic",
      productIds: ["cualquier-slug"],
    });
    expect(d.escalate).toBe(true);
    expect(d.reason).toBe("refurbished_paused");
  });

  it("does not treat a normal new-laptop ask as refurbished", () => {
    const d = evaluateHandoff({
      userText: "Busco un portátil nuevo para trabajo, 2 millones",
      replyContent: "Ok.",
      source: "openai",
      productIds: ["algo"],
    });
    expect(d.reason).not.toBe("refurbished_paused");
  });
});
