import { describe, expect, it } from "vitest";
import { crossKinguiWithBankos } from "../../classes/kingui/cross";
import { parseKinguiCatalog } from "../../classes/kingui/parse";

function catalog() {
  return parseKinguiCatalog({
    compact: {
      ids: ["bbva"],
      c: [
        ["Ácesur", "Salud", null, [[0, 30, "club"]], null, null],
        ["Café Brasilero", "Gastronomía", null, [[0, 10, "club"]], null, null],
      ],
    },
    workerHtml: `<script>const DATA = [{"n":"Ácesur","c":"Salud","o":[],"y":-34.899,"x":-56.159,"pt":[]}];\nconst PAGE = 60;</script>`,
    bases: {},
  });
}

const bankos = {
  brands: {
    "123": { brandId: "123", name: "Acesur" },
    "456": { brandId: "456", name: "Café Brasileño" },
  },
  locations: {
    "loc-1": {
      locationId: "loc-1",
      brandId: "123",
      location: { type: "Point", coordinates: [-56.159, -34.899] },
    },
  },
  brandLocations: { "123": ["loc-1"] },
  bankBrands: {
    bbva: {
      "123": {
        creditDescription: "30%",
        debitDescription: null,
        hasCredit: true,
        hasDebit: false,
      },
      "456": {
        creditDescription: "10%",
        debitDescription: null,
        hasCredit: true,
        hasDebit: false,
      },
    },
  },
};

describe("crossKinguiWithBankos", () => {
  it("reuses canonical brand, offer and location IDs after accent normalization", () => {
    const result = crossKinguiWithBankos(catalog(), bankos as any);
    const match = result.brands.find((brand) => brand.name === "Ácesur");
    expect(match?.bankosBrandId).toBe("123");
    expect(match?.bankosLocationIds).toEqual(["loc-1"]);
    expect(match?.offers[0]?.bankosOffer).toBe(true);
    expect(result.stats.matchedBrands).toBe(1);
    expect(result.stats.newBrands).toBe(1);
    expect(result.stats.matchedOffers).toBe(1);
    expect(result.stats.newOffers).toBe(1);
  });

  it("matches spacing and ampersand typography without treating them as different merchants", () => {
    const value = parseKinguiCatalog({
      compact: {
        ids: ["bbva"],
        c: [["Duciel", "Otros", null, [[0, 10, "club"]], null, null]],
      },
      workerHtml: "",
      bases: {},
    });
    const otherBankos = JSON.parse(JSON.stringify(bankos));
    otherBankos.brands["123"].name = "Du Ciel";
    const result = crossKinguiWithBankos(value, otherBankos);
    expect(result.brands[0]?.bankosBrandId).toBe("123");
  });

  it("uses a unique contained name at the same location as identity corroboration", () => {
    const nearCatalog = catalog();
    nearCatalog.brands.push({
      ...nearCatalog.brands[0]!,
      id: "kingui-near",
      name: "Restaurante Es Mercat",
      offers: [],
    });
    const nearBankos = JSON.parse(JSON.stringify(bankos));
    nearBankos.brands["789"] = { brandId: "789", name: "Es Mercat" };
    nearBankos.locations["loc-near"] = {
      locationId: "loc-near",
      brandId: "789",
      location: { type: "Point", coordinates: [-56.159, -34.899] },
    };
    nearBankos.brandLocations["789"] = ["loc-near"];
    const result = crossKinguiWithBankos(nearCatalog, nearBankos);
    expect(
      result.brands.find((brand) => brand.id === "kingui-near")?.bankosBrandId,
    ).toBe("789");
  });

  it("does not merge different merchants merely because their names are similar", () => {
    const result = crossKinguiWithBankos(catalog(), bankos as any);
    const other = result.brands.find(
      (brand) => brand.name === "Café Brasilero",
    );
    expect(other?.bankosBrandId).toBeNull();
    expect(other?.offers[0]?.bankosOffer).toBe(false);
  });

  it("never treats a missing Bankos catalog as zero overlap", () => {
    expect(() => crossKinguiWithBankos(catalog(), null)).toThrow(/Bankos/i);
  });
});
