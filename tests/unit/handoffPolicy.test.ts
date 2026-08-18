import { describe, expect, it } from "vitest";
import {
  appendHandoffNudge,
  evaluateHandoff,
  isWeakAdvisorTurn,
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

  it("escalates when the model flags escalate", () => {
    const d = evaluateHandoff({
      userText: "Busco algo raro",
      replyContent: "No lo tengo claro.",
      source: "openai",
      modelEscalate: true,
    });
    expect(d.escalate).toBe(true);
    expect(d.reason).toBe("model_escalate");
  });

  it("escalates after repeated weak turns", () => {
    const d = evaluateHandoff({
      userText: "mmm no",
      replyContent: "Necesito más info.",
      source: "fallback",
      productIds: [],
      weakTurnStreak: 2,
    });
    expect(d.escalate).toBe(true);
    expect(d.reason).toBe("repeated_miss");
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

  it("classifies weak turns", () => {
    expect(
      isWeakAdvisorTurn({
        source: "fallback",
        content: "Necesito más información",
        productIds: [],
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
});
