import { describe, expect, it, vi } from "vitest";
import { buildClassifyPrompt, classifyBatch, type KnownModel, resolveModel, toVerdict } from "../../classes/carquestions/classify";
import type { RedditPostRaw } from "../../classes/reddit";

const models: KnownModel[] = [
  { slug: "chevrolet-onix", brand: "Chevrolet", model: "Onix", listings: 400 },
  { slug: "hyundai-hb20", brand: "Hyundai", model: "HB20", listings: 300 },
  { slug: "citroen-c3", brand: "Citroën", model: "C3", listings: 200 },
  { slug: "mazda-3", brand: "Mazda", model: "3", listings: 50 },
  { slug: "tesla-3", brand: "Tesla", model: "3", listings: 5 },
];
const post = (id: string, title: string): RedditPostRaw =>
  ({ id, title, selftext: "", createdUtc: 1_797_000_000, author: "alguien", permalink: "/r/AutosUy/x" }) as unknown as RedditPostRaw;

describe("clasificador de hilos de autos", () => {
  it("resuelve modelos por nombre entero y sin adivinar", () => {
    expect(resolveModel("hyundai hb 20", models)).toBe("hyundai-hb20");
    expect(resolveModel("Citroen C3", models)).toBe("citroen-c3");
    expect(resolveModel("Onix", models)).toBe("chevrolet-onix");
    expect(resolveModel("Onix Plus", models)).toBeNull();
    // «3» solo puede ser de dos marcas.
    expect(resolveModel("3", models)).toBeNull();
  });

  it("lleva una búsqueda a su página", () => {
    const verdict = toVerdict(
      { kind: "search", models: ["Onix", "HB20"], transmission: "automatica", yearMin: 2020, priceMaxUsd: 9_900, body: "nave" },
      models,
      2026
    );
    expect(verdict).toMatchObject({ kind: "search", slug: "autos-automaticos-hasta-10000-dolares-desde-2020" });
  });

  it("no contesta otra pregunta cuando falta un modelo", () => {
    expect(toVerdict({ kind: "compare", models: ["Onix", "BYD Dolphin"] }, models, 2026).kind).toBe("other");
    expect(toVerdict({ kind: "search", models: ["BYD Dolphin"], priceMaxUsd: 15_000 }, models, 2026).kind).toBe("other");
  });

  it("manda a la página que ya existe", () => {
    expect(toVerdict({ kind: "search", models: ["Onix"], body: "hatchback" }, models, 2026)).toEqual({
      kind: "covered", slug: null, path: "/autos-usados-uruguay/precios/chevrolet-onix",
    });
  });

  it("el texto que lee el modelo no lleva autor ni enlace", () => {
    const prompt = buildClassifyPrompt([post("a1", "Busco auto")]);
    expect(prompt).not.toMatch(/alguien|AutosUy/);
  });

  it("una llamada fallida no se confunde con «otra cosa»", async () => {
    expect(await classifyBatch([post("a1", "x")], models, 2026, vi.fn().mockResolvedValue(null))).toBeNull();
    const ask = vi.fn().mockResolvedValue({ threads: [{ id: "a1", kind: "other", models: [] }, { id: "inventado", kind: "other", models: [] }] });
    expect([...(await classifyBatch([post("a1", "x")], models, 2026, ask))!.keys()]).toEqual(["a1"]);
  });
});
