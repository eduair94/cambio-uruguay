import { beforeEach, describe, expect, it, vi } from "vitest";

const stored = vi.hoisted(() => ({ set: vi.fn(async (..._args: unknown[]) => undefined) }));
vi.mock("../classes/ai_insight_cache", () => ({
  aiInsightCache: { hashPrompt: () => "hash-de-prueba", get: async () => null, set: stored.set },
}));
vi.mock("../classes/redis_cache", () => ({ redisCache: { get: async () => null, set: async () => undefined } }));

import { AIService } from "../classes/ai_service";

const COMPLETE =
  "## Dólar hoy\n\nEl mercado está estable.\n\n* **Conclusión:** El rango de venta es 42.50-43.00 y no hay volatilidad.";
const CUT = "## Mejores oportunidades del día en Uruguay\n\n| Divisa | Acción | Casa | Precio |\n|---";

function serviceAnswering(...answers: string[]) {
  const create = vi.fn(async () => ({
    choices: [{ finish_reason: "stop", message: { content: answers.shift() } }],
  }));
  const service = new AIService() as any;
  service.client = { chat: { completions: { create } } };
  return { service, create };
}

const ask = (service: any) => service.getInsight({ type: "market_summary", language: "es" }, []);

describe("AIService.getInsight: cuántas veces le pregunta al modelo", () => {
  beforeEach(() => stored.set.mockClear());

  it("una respuesta completa se pide una vez, va sin aviso y se guarda", async () => {
    const { service, create } = serviceAnswering(COMPLETE);
    const result = await ask(service);
    expect(create).toHaveBeenCalledTimes(1);
    expect(result).toMatchObject({ insight: COMPLETE, truncated: false });
    expect(stored.set).toHaveBeenCalledTimes(1);
  });

  it("una cortada se pide otra vez y se queda con la completa", async () => {
    const { service, create } = serviceAnswering(CUT, COMPLETE);
    const result = await ask(service);
    expect(create).toHaveBeenCalledTimes(2);
    expect(result).toMatchObject({ insight: COMPLETE, truncated: false });
  });

  it("cortada las dos veces: avisa y no se guarda", async () => {
    const { service, create } = serviceAnswering(CUT, CUT);
    const result = await ask(service);
    expect(create).toHaveBeenCalledTimes(2);
    expect(result.truncated).toBe(true);
    expect(result.insight).toContain("fue truncada");
    expect(stored.set).not.toHaveBeenCalled();
  });
});
