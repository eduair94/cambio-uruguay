import { describe, expect, it } from "vitest";
import { buildCarDictionary } from "../../classes/autos/catalog/dictionary";
import { matchPartModels } from "../../classes/autos/catalog/match";
import { slugify } from "../../classes/autos/normalize";
import { withPartsModels } from "../../classes/repuestos/dictionary";

const car = (brand: string, model: string) => ({ source: "mercadolibre" as const, brandId: brand, brand, modelId: `${brand}-${model}`, model });
const dictionary = withPartsModels(buildCarDictionary([car("Citroën", "C3"), car("Mitsubishi", "L200"), car("Ford", "Ka"), car("Mazda", "BT-50")], []));
const found = (text: string, brand: string | null = null) =>
  matchPartModels(text, dictionary, brand).models.map(model => `${slugify(model.brand)}-${model.slug}`);

describe("withPartsModels", () => {
  it.each([
    ["CITROEN XANTIA BERLINA 1.8 16V CAT", "citroen-xantia"], ["DAEWOO LANOS 1.4 CAT", "daewoo-lanos"],
    ["LIFAN / LIFAN 520", "lifan-520"], ["HYUNDAI H 1 FURG.CAJA CERR", "hyundai-h1"], ["FORD MONDEO BERLINA (GD)", "ford-mondeo"],
    ["MERCEDES CLASE M (W163) 2.3 16V CAT", "mercedes-benz-clase-m"], ["VOLVO SERIE 440 1.8I", "volvo-serie-440"],
    ["RENAULT 19 HATCHBACK (B/C53) TD", "renault-19"], ["Compresor Mazda Bt50dc", null],
  ])("%s", (text, wanted) => expect(found(text)[0] ?? null).toBe(wanted));

  it("never duplicates a model the car directory already has", () => {
    expect(dictionary.models.filter(model => model.slug.replace("-", "") === "l200")).toHaveLength(1);
    expect(found("MITSUBISHI L 200 (KA0/KB0) DI-D CAT")).toEqual(["mitsubishi-l200"]);
    expect(dictionary.models.filter(model => /^bt-?50$/.test(model.slug))).toHaveLength(1);
  });

  it("two ids for the same model do not cancel each other", () => {
    const twins = withPartsModels(buildCarDictionary([car("Chevrolet", "S10"), car("Chevrolet", "S10"), car("Chevrolet", "S-10")], []));
    expect(matchPartModels("Radiador Chevrolet S10 2.5 N 2017-2026", twins).models.map(model => model.slug)).toEqual(["s10"]);
  });

  it("does not change the dictionary it was given", () => {
    const base = buildCarDictionary([car("Mitsubishi", "L200")], []);
    withPartsModels(base);
    expect(base.models).toHaveLength(1);
    expect(base.models[0]!.names).not.toContain("l 200");
  });
});
