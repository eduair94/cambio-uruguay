import { describe, expect, it } from "vitest";
import { ASKING_POLICY, buildAskingModel, saysBrandNew, saysFurnished, saysGarage, type AskingObservation } from "../../classes/propertyyield/askingModel";

// A made-up market whose rule is known: rent = zone x surface^0.6 x 1.12 with a garage, and some noise.
const ZONES = { Pocitos: 60, Union: 40 } as const;
const PLACES = { Pocitos: { lat: -34.91, lng: -56.15 }, Union: { lat: -34.88, lng: -56.13 } } as const;
type Zone = keyof typeof ZONES;
const GARAGE = 1.12;
const truth = (zone: Zone, areaM2: number, garage: boolean) => ZONES[zone] * areaM2 ** 0.6 * (garage ? GARAGE : 1);
/** Always the same "random" numbers. */
function noise(seed: number) { let state = seed; return () => (state = state * 48271 % 2147483647) / 2147483647; }
const next = noise(7);
const scopesOf = (zone: Zone) => ({ barrio: `b|montevideo|${zone.toLowerCase()}` });
const home = (zone: Zone, areaM2: number, garage = false) => ({
  department: "Montevideo", locality: "Montevideo", neighborhood: zone, propertyType: "apartamento" as const,
  bedrooms: 2, bathrooms: 1, areaM2, garage, furnished: false, brandNew: false, point: PLACES[zone],
});
const market: AskingObservation[] = Array.from({ length: 1200 }, (_, index) => {
  const zone: Zone = index % 2 ? "Pocitos" : "Union", areaM2 = Math.round(40 + 60 * next()), garage = next() < 0.4;
  return { ...home(zone, areaM2, garage), id: `r${index}`, seller: `s${index % 40}`, scopes: scopesOf(zone), askUsd: truth(zone, areaM2, garage) * Math.exp(0.16 * (next() + next() - 1)) };
});
const model = buildAskingModel(market);
const accuracy = model.measure(1200);
const ask = (zone: Zone, areaM2: number, garage = false) => model.estimate(home(zone, areaM2, garage), scopesOf(zone))!;

describe("buildAskingModel", () => {
  it("recovers the rule from the adverts: zone, surface and garage", () => {
    for (const [zone, area, garage] of [["Pocitos", 50, false], ["Pocitos", 85, true], ["Union", 70, false]] as const)
      expect(Math.abs(ask(zone, area, garage).usd / truth(zone, area, garage) - 1), `${zone} ${area}`).toBeLessThan(0.05);
    expect(ask("Pocitos", 70, true).usd / ask("Pocitos", 70).usd).toBeCloseTo(GARAGE, 1);
  });

  it("measures itself with the advert hidden, and its range holds eight of ten", () => {
    expect(accuracy.coveragePct).toBe(100);
    expect(accuracy.medianErrorPct!).toBeLessThan(8);
    expect(accuracy.rangeHoldsPct!).toBeGreaterThan(74);
    expect(accuracy.rangeHoldsPct!).toBeLessThan(86);
    expect(ask("Pocitos", 60).errorPct).toBeGreaterThan(0);
  });

  it("does not let an advert, nor its copy under another agency, vote on itself", () => {
    const odd: AskingObservation = { ...home("Pocitos", 61), id: "odd", seller: "x", scopes: scopesOf("Pocitos"), askUsd: 2500 };
    const copies = ["y", "z"].map((seller, index) => ({ ...odd, id: `copy${index}`, seller }));
    const known = buildAskingModel([...market, odd, ...copies]);
    expect(known.size).toBe(model.size + 1);
  });

  it("abstains with few adverts, one publisher, or in another zone", () => {
    const few = market.filter(row => row.neighborhood === "Pocitos");
    const estimate = (rows: AskingObservation[], zone: Zone = "Pocitos") => buildAskingModel(rows).estimate(home(zone, 60), scopesOf(zone));
    expect(estimate(few.slice(0, ASKING_POLICY.minimum.barrio - 1))).toBeNull();
    expect(estimate(few.slice(0, 20).map(row => ({ ...row, seller: "Única" })))).toBeNull();
    expect(estimate(few.slice(0, 20))).not.toBeNull();
    expect(estimate(few, "Union")).toBeNull();
  });

  it("counts the homes around the corner, in the next neighbourhood, and not the far ones", () => {
    const away = (km: number) => market.slice(0, 40).map(row => ({ ...row, point: { lat: PLACES.Pocitos.lat + km / 111.2, lng: PLACES.Pocitos.lng }, scopes: { barrio: "b|montevideo|otro" } }));
    const at = (km: number) => buildAskingModel(away(km)).estimate(home("Pocitos", 60), scopesOf("Pocitos"));
    expect(at(0.5)).not.toBeNull();
    expect(at(3)).toBeNull();
  });

  it("counts once a home listed under several neighbouring barrios", () => {
    const flat: AskingObservation = { ...home("Pocitos", 60), id: "flat", seller: "x", scopes: scopesOf("Pocitos"), askUsd: 700 };
    const copies = ["Buceo", "Malvin"].map((neighborhood, index) => ({
      ...flat, id: `flat${index}`, seller: `y${index}`, neighborhood, scopes: { barrio: `b|montevideo|${neighborhood.toLowerCase()}` },
    }));
    const few = market.filter(row => row.neighborhood === "Pocitos").slice(0, 12);
    for (const rows of [[...few, flat, ...copies], [...copies, flat, ...few]]) {
      const result = buildAskingModel(rows).estimate(home("Pocitos", 60), scopesOf("Pocitos"))!;
      expect(result.comparables.filter(item => item.id.startsWith("flat")).map(item => item.id)).toEqual(["flat"]);
    }
  });

  it("ignores a figure typed with one digit more", () => {
    const typo = market.map((row, index) => index % 25 ? row : { ...row, askUsd: row.askUsd * 10 });
    expect(Math.abs(buildAskingModel(typo).estimate(home("Pocitos", 60), scopesOf("Pocitos"))!.usd / truth("Pocitos", 60, false) - 1)).toBeLessThan(0.06);
  });

  it("finds the same nearest homes whatever order the adverts come in", () => {
    // Without copies: of two equal adverts the first one read stands for both.
    const copy = (row: AskingObservation) => `${row.areaM2}|${Math.round(row.askUsd)}`;
    const rows = market.filter((row, index) => market.findIndex(other => copy(other) === copy(row)) === index);
    const [there, back] = [rows, [...rows].reverse()].map(list => buildAskingModel(list).estimate(home("Union", 66), scopesOf("Union"))!);
    const { usd, comparables } = there!;
    expect(back!.usd).toBeCloseTo(usd, 4);
    expect(back!.comparables.map(row => row.id)).toEqual(comparables.map(row => row.id));
  });
});

describe("a pin far from its own zone", () => {
  it("still weighs the comparables of the zone", () => {
    const lost = { ...home("Union", 66), point: { lat: -30.2, lng: -57.6 } };
    const pinned = market.map(row => ({ ...row, point: { lat: -34.88, lng: -56.13 } }));
    const estimate = buildAskingModel(pinned).estimate(lost, scopesOf("Union"))!;
    expect(estimate.usd).toBeGreaterThan(0);
    expect(estimate.effectiveN).toBeGreaterThan(1);
  });
});

describe("what the text says", () => {
  it("reads a garage and furniture, not the lack of them", () => {
    expect(saysGarage("Con cochera fija")).toBe(true);
    expect(saysGarage("Sin garaje")).toBe(false);
    for (const text of ["Opción a garage", "Opción garage", "Opción comprar cochera", "No cuenta con cochera", "No dispone de garaje"]) expect(saysGarage(text), text).toBe(false);
    expect(saysBrandNew("Apartamento a estrenar")).toBe(true);
    expect(saysBrandNew("Cocina a estrenar")).toBe(false);
    expect(saysFurnished("Totalmente amoblado")).toBe(true);
    expect(saysFurnished("Cocina amoblada")).toBe(false);
    expect(saysFurnished("Se alquila sin amoblar")).toBe(false);
  });
});
