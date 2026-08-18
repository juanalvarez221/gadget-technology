import { describe, expect, it } from "vitest";
import {
  formatPersonaForPrompt,
  hasPersonaSignal,
  inferClientPersona,
} from "@/modules/inspector/persona";
import { buildInspectorSystemPrompt } from "@/modules/inspector/systemPrompt";

describe("inferClientPersona", () => {
  it("extracts a name without treating occupation as a name", () => {
    const persona = inferClientPersona(
      "Hola, me llamo camila. Soy estudiante y busco un portátil para Figma"
    );
    expect(persona.displayName).toBe("Camila");
    expect(persona.occupation).toBe("estudiante");
    expect(persona.categorySlug).toBe("portatiles");
    expect(persona.useCase).toMatch(/Figma/i);
  });

  it("does not treat 'soy estudiante' as a display name", () => {
    const persona = inferClientPersona("soy estudiante de diseño");
    expect(persona.displayName).toBeNull();
    expect(persona.occupation).toBe("estudiante");
  });

  it("detects office work and category from a mouse-less laptop ask", () => {
    const persona = inferClientPersona(
      "Necesito un portátil para excel y zoom en la oficina"
    );
    expect(persona.occupation).toBe("oficina / contabilidad");
    expect(persona.categorySlug).toBe("portatiles");
  });

  it("detects a shop / local as negocio", () => {
    const persona = inferClientPersona(
      "Hola busco un portatil para mi local de sexshop"
    );
    expect(persona.occupation).toBe("negocio / comercio");
    expect(persona.categorySlug).toBe("portatiles");
  });

  it("returns empty signals for a bare greeting", () => {
    const persona = inferClientPersona("hola");
    expect(hasPersonaSignal(persona)).toBe(false);
    expect(formatPersonaForPrompt(persona)).toMatch(/Todavía no se presentó/i);
  });
});

describe("buildInspectorSystemPrompt", () => {
  it("injects the inferred persona and the personal why contract", () => {
    const prompt = buildInspectorSystemPrompt(
      "PRODUCTOS: (vacío)",
      [],
      inferClientPersona("Me llamo Juan, busco un portátil para programar")
    );
    expect(prompt).toContain("Juan");
    expect(prompt).toContain("desarrollo de software");
    expect(prompt).toMatch(/por qué le sirve/i);
  });
});
