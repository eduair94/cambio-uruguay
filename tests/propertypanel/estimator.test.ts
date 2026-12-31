import mongoose from "mongoose";
import { describe, expect, it } from "vitest";
import { answerWith, estimatorOf, placeLabel, questionOf, seasonOf, stepsOf, zoneOf, type EstimatorHome, type EstimatorQuestion } from "../../classes/propertypanel/estimator";
import { buildTimeModel, type Spell } from "../../classes/propertypanel/time";
import { buildAskingModel, type AskingObservation } from "../../classes/propertyyield/askingModel";
import { zoneKeys } from "../../classes/propertyyield/observations";
import type { SeasonalRentalListing } from "../../classes/propertyyield/types";

// Always the same «random» numbers.
let state = 11;
const next = () => (state = (state * 48271) % 2147483647) / 2147483647;
const ZONES = [["Montevideo", "", "Pocitos", 60], ["Montevideo", "", "Unión", 40], ["Salto", "Salto Nuevo", "", 25], ["Maldonado", "Punta del Este", "Península", 90]] as const;
const homes = (scale: number, count = 1_600): AskingObservation[] => Array.from({ length: count }, (_, i) => {
  const [department, locality, neighborhood, base] = ZONES[i % ZONES.length]!, areaM2 = Math.round(35 + 70 * next()), garage = next() < 0.4, bedrooms = 1 + (i % 3);
  return {
    id: `h${i}`, department, locality, neighborhood, propertyType: "apartamento", bedrooms, bathrooms: 1, areaM2, garage, furnished: next() < 0.2, brandNew: false, point: null,
    seller: `s${i % 40}`, scopes: zoneKeys(department, locality, neighborhood), askUsd: scale * base * areaM2 ** 0.6 * (garage ? 1.12 : 1) * Math.exp(0.16 * (next() + next() - 1)),
  };
});
const TODAY = 20_800, spells: Spell[] = Array.from({ length: 6_000 }, (_, i) => {
  const dear = i % 2 === 0, life = Math.floor(Math.log(1 - (i % 997) / 997) / Math.log(1 - (dear ? 0.012 : 0.032))), start = TODAY - 60 + (i % 50);
  return { start, end: Math.min(TODAY, start + life), gone: start + life < TODAY ? 1 : 0, source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, gapPct: dear ? 25 : -20 };
});
const { check, learned, model: weeks } = buildTimeModel(spells, { from: TODAY - 60, to: TODAY });
const models = { rent: buildAskingModel(homes(1)), sale: buildAskingModel(homes(150)) };
const accuracy = { rent: models.rent.measure(800), sale: models.sale.measure(800) };
const { homes: stored, model } = estimatorOf(models, { generatedAt: "2026-12-30T15:00:00.000Z", usdUyu: 40, accuracy, time: { learned, check } });
/** What the database gives back. */
const { BSON } = mongoose.mongo, kept = BSON.deserialize(BSON.serialize(model)) as typeof model;

const question = (over: Partial<EstimatorQuestion> = {}) => ({
  operation: "rent" as "rent" | "sale", department: "Montevideo", zone: "Pocitos", propertyType: "apartamento" as const, bedrooms: 2, bathrooms: 1, areaM2: 60, garage: false, furnished: false, brandNew: false, asking: null, ...over,
}) as EstimatorQuestion & { operation: "rent" | "sale" };
/** What the store reads for one step: that zone, a bedroom more or less. */
const read = (asked: ReturnType<typeof question>, [scope, key]: [string, string]): EstimatorHome[] =>
  stored.filter(row => row.operation === asked.operation && row.home.scopes[scope as "barrio"] === key && Math.abs(row.home.bedrooms - asked.bedrooms) <= 1);
const answer = (asked: ReturnType<typeof question>, step = 0) => { const zone = zoneOf(kept, asked)!, at = stepsOf(zone)[step]!; return answerWith(kept, asked, zone, at, read(asked, at)); };

describe("the estimate of a home nobody published", () => {
  it("is the figure the whole model gives, read from its zone alone", () => {
    for (const operation of ["rent", "sale"] as const) for (const [department, locality, neighborhood] of ZONES) for (const [bedrooms, areaM2, garage] of [[1, 40, false], [2, 75, true], [3, null, false]] as const) {
      const asked = question({ operation, department, zone: neighborhood || locality, bedrooms, areaM2, garage });
      const whole = models[operation].estimate({ ...asked, locality, neighborhood, point: null }, { ...zoneKeys(department, locality, neighborhood) })!;
      const got = answer(asked)!;
      expect(got, `${operation} ${neighborhood || locality} ${bedrooms}`).toMatchObject({ usd: Math.round(whole.usd), lowUsd: Math.round(whole.lowUsd), highUsd: Math.round(whole.highUsd), n: whole.n, scope: whole.scope, errorPct: whole.errorPct });
      expect(got.comparables.map(row => row.key)).toEqual(whole.comparables.slice(0, 12).map(row => row.id));
    }
  });

  it("says where the owner's price falls, in pesos too", () => {
    const { usd, highUsd } = answer(question())!;
    expect(answer(question({ asking: { amount: usd * 40, currency: "UYU" } }))!.asking).toMatchObject({ gapPct: expect.closeTo(0, 0), position: "within" });
    expect(answer(question({ asking: { amount: highUsd * 1.1, currency: "USD" } }))!.asking!.position).toBe("above");
    expect(answer(question())!.asking).toBeNull();
  });

  it("tells the weeks of a dearer price, as the panel does, and none for a sale", () => {
    const [portal] = answer(question({ asking: { amount: answer(question())!.usd * 1.4, currency: "USD" } }))!.time;
    expect(portal!.at.map(row => row.asked)).toEqual([false, false, false, false, true]);
    expect(portal!.at.at(-1)!.halfWeeks!).toBeGreaterThan(portal!.at[0]!.halfWeeks!);
    const same = weeks.of({ source: "infocasas", department: "Montevideo", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, gapPct: 20 })!;
    expect(portal!.at[3]).toMatchObject({ gapPct: 20, halfWeeks: same.halfWeeks, fromWeeks: same.fromWeeks });
    expect(answer(question({ operation: "sale" }))!.time).toEqual([]);
  });

  it("does not answer with too few alike", () => {
    const asked = question({ propertyType: "casa" });
    expect(answer(asked)).toBeNull();
  });
});

describe("the question", () => {
  const query = { operation: "rent", department: "Montevideo", zone: "union", type: "apartamento", bedrooms: "2", area: "60", garage: "1", asking: "30000", currency: "UYU" };
  it("reads a query string", () => {
    expect(questionOf(query)).toMatchObject({ bedrooms: 2, bathrooms: null, areaM2: 60, garage: true, furnished: false, asking: { amount: 30_000, currency: "UYU" } });
    expect(zoneOf(kept, questionOf(query)!)).toMatchObject({ name: "Unión", rent: expect.any(Number) });
    expect(zoneOf(kept, questionOf({ ...query, zone: "Springfield" })!)).toBeNull();
  });
  it("refuses what is not one", () => {
    for (const wrong of [{ operation: "buy" }, { type: "terreno" }, { bedrooms: "" }, { bedrooms: "1.5" }, { bedrooms: "x" }, { area: "3" }, { asking: "-1" }, { currency: "EUR" }, { zone: "" }, { department: ["Montevideo"] }])
      expect(questionOf({ ...query, ...wrong }), JSON.stringify(wrong)).toBeNull();
  });
  it("is the same one when it differs only in what does not change the answer", () => {
    const asked = { ...query, operation: "season" };
    expect(questionOf({ ...asked, area: "61", bathrooms: "2" })).toEqual(questionOf({ ...asked, garage: "", asking: "" }));
    expect(questionOf({ ...query, area: "60.02" })).toEqual(questionOf(query));
    expect(questionOf({ ...query, bedrooms: "9" })).toEqual(questionOf({ ...query, bedrooms: "5" }));
  });
  it("offers the town where a department has no barrio", () => expect(model.zones.map(zone => zone.name)).toEqual(["Península", "Pocitos", "Unión", "Salto", "Salto Nuevo"]));
  it("writes a place as a person does", () => {
    for (const [name, label] of [["PUNTA CARRETAS", "Punta Carretas"], ["solymar", "Solymar"], ["Punta Del Este", "Punta del Este"], ["La Barra", "La Barra"], ["club del lago", "Club del Lago"], ["P. Coloradas", "P. Coloradas"], ["Brava | Lobos", "Brava | Lobos"]])
      expect(placeLabel(name!)).toBe(label);
  });
  it("answers for a small department as a whole", () => {
    const asked = question({ department: "Salto", zone: "Salto" });
    expect(stepsOf(zoneOf(kept, asked)!)).toEqual([["departamento", "d|salto"]]);
    expect(answer(asked)).toMatchObject({ scope: "departamento", n: 40 });
  });
});

describe("the summer", () => {
  const listing = (i: number, over: Partial<SeasonalRentalListing> = {}): SeasonalRentalListing => ({
    id: `s${i}`, source: "infocasas", listingId: `${i}`, url: "", sellerName: `Dueño ${i}`, department: "Maldonado", locality: "Punta del Este", neighborhood: "Península", propertyType: "apartamento", bedrooms: 2, bathrooms: 1, area: null, guests: 4,
    seasons: [{ key: "enero", days: 31, usd: 5_000 + 100 * i, begins: "2027-01-01" }], lastSeen: "2026-12-29T00:00:00.000Z", ...over,
  });
  const TODAY_ISO = "2026-12-30";
  const zone = { department: "Maldonado", name: "Península", neighborhood: "Península", locality: "Punta del Este", rent: 9, sale: 9 };
  it("tells what owners ask for the whole period, only with enough of them", () => {
    const eight = Array.from({ length: 9 }, (_, i) => listing(i));
    expect(seasonOf(question({ zone: "Península" }), zone, eight, TODAY_ISO)).toEqual({ scope: "barrio", readAt: "2026-12-29", periods: [{ key: "enero", year: 2027, lowUsd: 5_200, usd: 5_400, highUsd: 5_600, n: 9 }] });
    expect(seasonOf(question(), zone, eight.slice(0, 4), TODAY_ISO)).toBeNull();
    expect(seasonOf(question({ bedrooms: 3 }), zone, eight, TODAY_ISO)).toBeNull();
    expect(seasonOf(question(), zone, eight.map(row => ({ ...row, neighborhood: "Aidy Grill" })), TODAY_ISO)).toMatchObject({ scope: "localidad" });
    expect(seasonOf(question(), zone, eight.map(row => ({ ...row, sellerName: "Una sola" })), TODAY_ISO)).toBeNull();
  });
  const january = (year: number, usd: number, count: number, from: number) => Array.from({ length: count }, (_, i) => listing(from + i, { seasons: [{ key: "enero", days: 31, usd, begins: `${year}-01-01` }] }));
  it("never mixes two summers, and prefers the one ahead as soon as enough owners priced it", () => {
    const at = (rows: SeasonalRentalListing[], today: string) => seasonOf(question(), zone, rows, today)!.periods.map(({ key, year, usd, n }) => ({ key, year, usd, n }));
    const last = january(2027, 5_000, 6, 0);
    expect(at([...last, ...january(2028, 9_000, 2, 10)], "2027-11-15")).toEqual([{ key: "enero", year: 2027, usd: 5_000, n: 6 }]);
    expect(at([...last, ...january(2028, 9_000, 5, 10)], "2027-11-15")).toEqual([{ key: "enero", year: 2028, usd: 9_000, n: 5 }]);
    expect(at([...last, ...january(2028, 9_000, 7, 10)], "2027-01-20")).toEqual([{ key: "enero", year: 2027, usd: 5_000, n: 6 }]);
  });
  it("does not hide the next summer of the town behind the last one of the barrio", () => {
    const town = january(2028, 9_000, 30, 10).map(row => ({ ...row, neighborhood: "Aidy Grill" })), last = january(2027, 5_000, 6, 0);
    expect(seasonOf(question(), zone, [...last, ...town], "2027-11-15")).toMatchObject({ scope: "localidad", periods: [{ year: 2028, usd: 9_000, n: 30 }] });
    expect(seasonOf(question(), zone, last, "2027-11-15")).toMatchObject({ scope: "barrio", periods: [{ year: 2027 }] });
  });
  it("adds the two fortnights of one summer, never of two", () => {
    const halves = (first: number, second: number) => Array.from({ length: 6 }, (_, i) => listing(i, { seasons: [{ key: "pqenero", days: 15, usd: 3_000, begins: `${first}-01-01` }, { key: "sqenero", days: 16, usd: 2_000, begins: `${second}-01-16` }] }));
    expect(seasonOf(question(), zone, halves(2027, 2027), TODAY_ISO)!.periods[0]).toMatchObject({ usd: 5_000, year: 2027 });
    expect(seasonOf(question(), zone, halves(2027, 2028), TODAY_ISO)).toBeNull();
  });
});
