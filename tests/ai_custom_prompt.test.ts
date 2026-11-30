import { describe, expect, it } from "vitest";
import {
  PUBLIC_CUSTOM_PROMPT_MAX,
  TRUSTED_CUSTOM_PROMPT_MAX,
  checkCustomPrompt,
  customPromptLimit,
} from "../classes/ai_custom_prompt";

// POST /ai/insights type=custom manda texto libre al proveedor de IA pago. La caja de pregunta de la
// portada lo usa sin clave, así que no se puede cerrar; sí acotar: quien no es el propio sitio
// (IP interna) ni una clave válida, una pregunta corta.
describe("techo del customPrompt según quién pide", () => {
  it("interno y clave válida: el techo holgado de los prompts armados por el sitio", () => {
    expect(customPromptLimit("internal")).toBe(TRUSTED_CUSTOM_PROMPT_MAX);
    expect(customPromptLimit("key")).toBe(TRUSTED_CUSTOM_PROMPT_MAX);
  });

  it("lector del sitio, anónimo o sin clasificar: una pregunta corta", () => {
    expect(customPromptLimit("site")).toBe(PUBLIC_CUSTOM_PROMPT_MAX);
    expect(customPromptLimit("anonymous")).toBe(PUBLIC_CUSTOM_PROMPT_MAX);
    expect(customPromptLimit(undefined)).toBe(PUBLIC_CUSTOM_PROMPT_MAX);
    expect(PUBLIC_CUSTOM_PROMPT_MAX).toBeLessThanOrEqual(500);
  });

  it("rechaza lo largo para el público y lo acepta para el sitio", () => {
    const long = "x".repeat(PUBLIC_CUSTOM_PROMPT_MAX + 1);
    expect(checkCustomPrompt(long, "anonymous")).toEqual({ error: "length", max: PUBLIC_CUSTOM_PROMPT_MAX });
    expect(checkCustomPrompt(long, "site")).toMatchObject({ error: "length" });
    expect(checkCustomPrompt(long, "internal")).toEqual({ prompt: long, max: TRUSTED_CUSTOM_PROMPT_MAX });
    expect(checkCustomPrompt("x".repeat(TRUSTED_CUSTOM_PROMPT_MAX + 1), "key")).toMatchObject({ error: "length" });
  });

  it("una pregunta corta pasa; ausente o vacía usa la del servicio; lo que no es texto, no", () => {
    expect(checkCustomPrompt("¿Dónde compro dólares hoy?", "anonymous")).toEqual({
      prompt: "¿Dónde compro dólares hoy?",
      max: PUBLIC_CUSTOM_PROMPT_MAX,
    });
    expect(checkCustomPrompt(undefined, "anonymous")).toEqual({ max: PUBLIC_CUSTOM_PROMPT_MAX });
    expect(checkCustomPrompt("", "anonymous")).toEqual({ max: PUBLIC_CUSTOM_PROMPT_MAX });
    expect(checkCustomPrompt({ a: 1 }, "internal")).toMatchObject({ error: "type" });
    expect(checkCustomPrompt(["x"], "anonymous")).toMatchObject({ error: "type" });
  });
});
