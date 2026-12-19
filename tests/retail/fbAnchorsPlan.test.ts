import { describe, expect, it } from "vitest";
import { equiparSpecs, specsFor } from "../../classes/equipar/classify";
import { EQUIPAR_CATEGORIES } from "../../classes/equipar/registry";
import { UY_INTERIOR_ANCHORS } from "../../classes/facebook/anchors";
import { MOVILIDAD_CATEGORIES } from "../../classes/movilidad/registry";
import { fbSearchesFor } from "../../classes/retail/sources/facebook";

const anchoredKeys = (specs: ReturnType<typeof equiparSpecs>) =>
  specs.filter((spec) => fbSearchesFor(spec).some((search) => search.location)).map((spec) => spec.key);

describe("Marketplace from the interior's capitals", () => {
  it("equipar reads the three big used appliances from every capital, and nothing else", () => {
    const specs = equiparSpecs();
    expect(anchoredKeys(specs)).toEqual(["heladera", "lavarropas", "cocina"]);
    for (const spec of specs.filter((s) => s.fbAnchors)) {
      const anchored = fbSearchesFor(spec).filter((search) => search.location);
      expect(anchored.map((search) => search.location)).toEqual([...UY_INTERIOR_ANCHORS]);
      // One wording per capital: its first.
      expect(new Set(anchored.map((search) => search.query))).toEqual(new Set([spec.fbQueries![0]]));
    }
    const anchored = specs.flatMap((spec) => fbSearchesFor(spec)).filter((search) => search.location);
    expect(anchored).toHaveLength(3 * UY_INTERIOR_ANCHORS.length);
    expect(EQUIPAR_CATEGORIES.filter((category) => category.fbAnchors)).toHaveLength(3);
  });

  it("movilidad reads both vehicles from every capital", () => {
    const specs = specsFor(MOVILIDAD_CATEGORIES);
    expect(anchoredKeys(specs)).toEqual(["monopatin-electrico", "bicicleta-electrica"]);
    expect(specs.reduce((n, spec) => n + fbSearchesFor(spec).length, 0)).toBe(8 + 2 * UY_INTERIOR_ANCHORS.length);
  });
});
