import mongoose from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { questionOf, estimatorOf, type EstimatorQuestion } from "../../classes/propertypanel/estimator";
import { buildTimeModel } from "../../classes/propertypanel/time";
import { buildAskingModel, type AskingObservation } from "../../classes/propertyyield/askingModel";
import { zoneKeys } from "../../classes/propertyyield/observations";

const { BSON } = mongoose.mongo;
const collections = new Map<string, any[]>(), reads: { name: string; found: number }[] = [];
const at = (row: any, path: string): any => path.split(".").reduce((value, key) => value?.[key], row);
/** The operators these queries use; another one fails the test. */
const matches = (row: any, filter: Record<string, any>): boolean => Object.entries(filter).every(([path, wanted]) => {
  const value = at(row, path);
  if (wanted === null || typeof wanted !== "object") return value === wanted;
  return Object.entries(wanted).every(([operator, limit]: [string, any]) => {
    if (operator === "$gte") return value >= limit;
    if (operator === "$lte") return value <= limit;
    throw new Error(`unknown operator ${operator}`);
  });
});
const collection = (name: string) => {
  const find = (filter: Record<string, any>) => {
    const rows = (collections.get(name) ?? []).filter(row => matches(row, filter)).map(row => BSON.deserialize(BSON.serialize(row)));
    reads.push({ name, found: rows.length });
    return rows;
  };
  return { find: (filter: any) => ({ toArray: async () => find(filter) }), findOne: async (filter: any) => find(filter)[0] ?? null };
};
const apiAppConnection = vi.fn(async () => ({ db: { collection } }));
vi.mock("../../classes/appdb", async original => ({ ...await original<typeof import("../../classes/appdb")>(), apiAppConnection, appConnection: () => { throw new Error("the API uses its own connection"); } }));

const homes = (scale: number): AskingObservation[] => Array.from({ length: 900 }, (_, i) => {
  const [neighborhood, base] = ([["Pocitos", 60], ["Unión", 40]] as const)[i % 2]!, areaM2 = 40 + (i % 60);
  return {
    id: `h${i}`, department: "Montevideo", locality: "", neighborhood, propertyType: "apartamento", bedrooms: 1 + (i % 4), bathrooms: 1, areaM2, garage: false, furnished: false, brandNew: false, point: null,
    seller: `s${i % 40}`, scopes: zoneKeys("Montevideo", "", neighborhood), askUsd: scale * base * areaM2 ** 0.6 * (1 + (i % 7) / 50),
  };
});
const models = { rent: buildAskingModel(homes(1)), sale: buildAskingModel(homes(150)) };
const { learned, check } = buildTimeModel([], { from: 0, to: 60 });
const NOW = new Date("2026-12-31T15:00:00.000Z");
const ask = (over: Record<string, string> = {}): EstimatorQuestion => questionOf({ operation: "rent", department: "Montevideo", zone: "Pocitos", type: "apartamento", bedrooms: "2", area: "60", ...over })!;

describe("the estimator over the database", () => {
  let store: typeof import("../../classes/propertypanel/estimatorStore");
  beforeEach(async () => {
    vi.useFakeTimers({ now: NOW });
    vi.resetModules();
    apiAppConnection.mockClear();
    reads.length = 0;
    const { homes: rows, model } = estimatorOf(models, { generatedAt: "2026-12-31T14:55:00.000Z", usdUyu: 40, accuracy: { rent: models.rent.measure(200), sale: models.sale.measure(200) }, time: { learned, check } });
    collections.set("propertypanelhomes", rows);
    collections.set("propertypanelmetas", [{ key: "uy" }, { key: "estimator", ...model }]);
    collections.set("seasonalrentallistings", []);
    store = await import("../../classes/propertypanel/estimatorStore");
  });

  it("gives the whole model's figure after reading only that zone, operation and size", async () => {
    for (const operation of ["rent", "sale"] as const) {
      const whole = models[operation].estimate({ ...ask(), locality: "", neighborhood: "Pocitos", point: null }, zoneKeys("Montevideo", "", "Pocitos"))!;
      reads.length = 0;
      expect(await store.estimateProperty(ask({ operation }))).toMatchObject({ status: "ok", zone: { name: "Pocitos" }, estimate: { usd: Math.round(whole.usd), n: whole.n, highUsd: Math.round(whole.highUsd) } });
      const read = reads.filter(row => row.name === "propertypanelhomes");
      // Pocitos is half of the 900, and 1 to 3 bedrooms three quarters of each half.
      expect(read).toHaveLength(1);
      expect(read[0]!.found).toBeGreaterThan(200);
      expect(read[0]!.found).toBeLessThan(460);
    }
  });

  it("says when a place is unknown and when there are too few, and never answers with an old model", async () => {
    expect(await store.estimateProperty(ask({ zone: "Springfield" }))).toMatchObject({ status: "unknown_zone", estimate: null });
    expect(await store.estimateProperty(ask({ type: "casa" }))).toMatchObject({ status: "too_few", estimate: null });
    expect((await store.estimatorZones())!.zones.map(zone => zone.name)).toEqual(["Pocitos", "Unión"]);
    vi.setSystemTime(new Date("2027-01-05T15:00:00.000Z"));
    expect(await store.estimateProperty(ask())).toBeNull();
    expect(await store.estimatorZones()).toBeNull();
  });

  it("asks again after a failed connection", async () => {
    apiAppConnection.mockRejectedValueOnce(new Error("no server"));
    await expect(store.estimateProperty(ask())).rejects.toThrow("no server");
    expect(await store.estimateProperty(ask())).toMatchObject({ status: "ok" });
  });

  it("asks again while the job has not saved a model", async () => {
    const saved = collections.get("propertypanelmetas")!;
    collections.set("propertypanelmetas", [{ key: "uy" }]);
    expect(await store.estimateProperty(ask())).toBeNull();
    collections.set("propertypanelmetas", saved);
    expect(await store.estimateProperty(ask())).toMatchObject({ status: "ok" });
  });

  it("reads of the summer only the homes alike in that department", async () => {
    const row = (i: number, over = {}) => ({
      department: "Montevideo", locality: "", neighborhood: "Pocitos", propertyType: "apartamento", bedrooms: 2, sellerName: `Dueño ${i}`, lastSeen: "2026-12-29T00:00:00.000Z",
      seasons: [{ key: "enero", days: 31, usd: 3_000, begins: "2027-01-01" }], ...over,
    });
    collections.set("seasonalrentallistings", [...Array.from({ length: 6 }, (_, i) => row(i)), row(7, { department: "Rocha" }), row(8, { bedrooms: 3 }), row(9, { propertyType: "casa" }), row(10, { lastSeen: "2026-10-01T00:00:00.000Z" })]);
    expect(await store.estimateProperty(ask({ operation: "season" }))).toMatchObject({ status: "ok", estimate: null, season: { readAt: "2026-12-29", periods: [{ key: "enero", year: 2027, usd: 3_000, n: 6 }] } });
    expect(reads.find(read => read.name === "seasonalrentallistings")!.found).toBe(6);
  });
});
