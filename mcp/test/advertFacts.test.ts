import { describe, expect, it } from "vitest";
import { advertLine, advertSaid, type RawAdvert } from "../src/advertFacts";
import { compactCar, carLine } from "../src/cars/compact";
import { carSearchParams } from "../src/cars/search";
import { compactRental, rentalLine } from "../src/rentals/compact";

const DEALER: RawAdvert = {
  says: ["financia", "financia_banco", "financia_casa", "sin_entrega", "permuta"],
  financing: {
    bank: { fundedPct: 100, months: 60, entryUsd: 0 },
    house: { downPct: 50, clearing: true, entryUsd: 4750 },
    entryUsd: 0,
  },
};

describe("what the text of an advert says", () => {
  it("writes each way of paying, and marks our own figure", () => {
    expect(advertSaid(DEALER)).toEqual({
      financing: "quien vende (entrega ≈ US$ 4.750, aunque esté en el Clearing); un banco (sin entrega, hasta 60 cuotas)",
      downPaymentUsd: 0,
      says: ["acepta permuta"],
    });
    expect(advertLine({ says: ["financia", "financia_casa"] })).toBe("según su texto: financia quien vende");
  });

  it("says nothing when the advert does not", () => {
    for (const nothing of [null, undefined, {}, { says: [] }]) {
      expect(advertSaid(nothing)).toBeUndefined();
      expect(advertLine(nothing)).toBe("");
    }
  });

  it("travels with a car and asks the site for it", () => {
    const c = compactCar({ key: "ml-1", title: "Gol", priceUsd: 9500, advert: DEALER });
    expect(c.advertSays?.financing).toContain("quien vende");
    expect(carLine(c)).toContain("según su texto: financia quien vende");
    expect(carSearchParams({ says: ["financia_casa", "permuta"], downPaymentMaxUsd: 5000 }, {})).toMatchObject({
      dice: "financia_casa,permuta",
      entregaMax: 5000,
    });
    expect(carSearchParams({}, {}).dice).toBeUndefined();
  });

  it("travels with the shown advert of a rental", () => {
    const r = compactRental({
      key: "k",
      offers: [{ price: 20000, currency: "UYU", advert: { says: ["servicios_incluidos"], terms: { contractMonths: 24, depositMonths: 1 } } }],
    });
    expect(r.advertSays).toEqual({ contractMonths: 24, depositMonths: 1, says: ["incluye agua, luz o internet"] });
    expect(rentalLine(r)).toContain("según su texto: contrato de 24 meses, depósito de 1 mes, incluye agua, luz o internet");
  });
});
