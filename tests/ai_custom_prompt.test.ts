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

import { PUBLIC_CUSTOM_PER_HOUR, customBudgetKey, takeCustomBudget } from "../classes/ai_custom_prompt";

// 21/12/2026: cada pregunta distinta es una llamada paga, y un pedido con Origin del sitio no tenía
// ningún límite de pedidos. Un tope por IP y hora para las preguntas libres del público.
describe("tope por hora de preguntas libres", () => {
  const fakeRedis = () => {
    const store = new Map<string, number>();
    const expires = new Map<string, number>();
    return {
      store,
      expires,
      incr: async (k: string) => {
        store.set(k, (store.get(k) ?? 0) + 1);
        return store.get(k)!;
      },
      expire: async (k: string, s: number) => {
        expires.set(k, s);
        return 1;
      },
    };
  };
  const at = new Date("2026-12-21T05:30:00Z");

  it("deja pasar las primeras y frena la siguiente con lo que falta para la hora", async () => {
    const redis = fakeRedis();
    for (let i = 0; i < PUBLIC_CUSTOM_PER_HOUR; i++) {
      expect((await takeCustomBudget(redis, "1.2.3.4", at)).allowed).toBe(true);
    }
    const over = await takeCustomBudget(redis, "1.2.3.4", at);
    expect(over.allowed).toBe(false);
    expect(over.retryAfter).toBe(30 * 60);
    expect(redis.expires.get(customBudgetKey("1.2.3.4", at))).toBeGreaterThanOrEqual(3600);
  });

  it("cada IP y cada hora cuentan aparte", async () => {
    const redis = fakeRedis();
    for (let i = 0; i <= PUBLIC_CUSTOM_PER_HOUR; i++) await takeCustomBudget(redis, "1.2.3.4", at);
    expect((await takeCustomBudget(redis, "5.6.7.8", at)).allowed).toBe(true);
    const nextHour = new Date(at.getTime() + 3_600_000);
    expect((await takeCustomBudget(redis, "1.2.3.4", nextHour)).allowed).toBe(true);
  });

  it("sin Redis o con Redis caído la pregunta pasa", async () => {
    expect((await takeCustomBudget(null, "1.2.3.4", at)).allowed).toBe(true);
    const broken = { incr: async () => { throw new Error("down"); }, expire: async () => 1 };
    expect((await takeCustomBudget(broken, "1.2.3.4", at)).allowed).toBe(true);
  });
});
