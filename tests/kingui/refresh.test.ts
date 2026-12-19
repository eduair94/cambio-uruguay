import { describe, expect, it } from "vitest";
import { buildKinguiSnapshot } from "../../classes/kingui/refresh";

function sources() {
  return {
    compact: {
      ids: ["bbva"],
      c: [["Acesur", "Salud", null, [[0, 30, "club"]], null, null]],
    },
    workerHtml: `<script>const GENERADO = "2026-12-19T01:00:00.000Z";\nconst DATA = [{"n":"Acesur","c":"Salud","o":[{"p":30,"x":"30% BBVA","i":"bbva_acesur","t":"BBVA"}],"y":-34.899,"x":-56.159,"pt":[]}];\nconst PAGE = 60;</script>`,
    bases: {
      bbva_acesur: { u: "https://bbva.com.uy/acesur.pdf", l: ["Tope $ 1.500"] },
    },
  };
}

const bankos = {
  brands: { "123": { brandId: "123", name: "Acesur" } },
  locations: {},
  brandLocations: {},
  bankBrands: {
    bbva: { "123": { creditDescription: "30%", hasCredit: true } },
  },
};

describe("buildKinguiSnapshot", () => {
  it("builds the dated, crossed snapshot and its coverage statistics", () => {
    const snapshot = buildKinguiSnapshot(sources(), bankos as any);
    expect(snapshot.key).toBe("latest");
    expect(snapshot.sourceGeneratedAt).toBe("2026-12-19T01:00:00.000Z");
    expect(snapshot.stats).toMatchObject({
      totalBrands: 1,
      matchedBrands: 1,
      newBrands: 0,
      totalOffers: 1,
      matchedOffers: 1,
      newOffers: 0,
    });
    expect(snapshot.data.brands[0]?.bankosBrandId).toBe("123");
    expect(snapshot.data.brands[0]?.offers[0]?.conditions).toEqual([
      "Tope $ 1.500",
    ]);
  });

  it("refuses to replace an enriched snapshot when the detailed worker feed disappears", () => {
    const value = sources();
    value.workerHtml = "";
    expect(() => buildKinguiSnapshot(value, bankos as any)).toThrow(
      /detalle|worker/i,
    );
  });

  it("refuses a thin compact pull", () => {
    const value = sources();
    value.compact.c = [];
    expect(() => buildKinguiSnapshot(value, bankos as any)).toThrow(
      /flaca|marcas/i,
    );
  });
});
