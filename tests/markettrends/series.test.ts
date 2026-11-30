import { describe, expect, it } from "vitest";
import { childrenOf, fxPoints, marketPoints } from "../../classes/markettrends/series";
import type { MarketBedrooms, MarketSeriesDoc, MarketTypeBucket } from "../../classes/marketseries/types";
import { carDoc, housingDoc } from "./fixtures";

const flat = () => ({ med: 100, n: 40 });

describe("fxPoints [RF 2]", () => {
  it("keeps one point per day (the last one), sorted, n = 1", () => {
    const out = fxPoints([
      { date: "2026-11-03", value: 40 },
      { date: "2026-11-01", value: 39 },
      { date: "2026-11-03", value: 41 },
      { date: "2026-11-02", value: 39.5 },
    ]);
    expect(out).toEqual([
      { d: "2026-11-01", v: 39, n: 1 },
      { d: "2026-11-02", v: 39.5, n: 1 },
      { d: "2026-11-03", v: 41, n: 1 },
    ]);
  });

  it("drops values that cannot be a price; weekends are simply absent", () => {
    const out = fxPoints([
      { date: "2026-11-06", value: 40 },
      { date: "2026-11-07", value: Number.NaN },
      { date: "2026-11-08", value: 0 },
      { date: "2026-11-09", value: 40.2 },
    ]);
    expect(out.map((p) => p.d)).toEqual(["2026-11-06", "2026-11-09"]);
  });
});

describe("marketPoints [RF 1]", () => {
  it("skips days without a published median, never fills them", () => {
    const doc = housingDoc("alquiler", "UYU", "todas", "any", "uy", (i) => ({ med: i % 2 ? null : 100 + i, n: 50 + i }), { length: 6 });
    expect(marketPoints(doc)).toEqual([
      { d: "2026-09-18", v: 100, n: 50 },
      { d: "2026-09-20", v: 102, n: 52 },
      { d: "2026-09-22", v: 104, n: 54 },
    ]);
  });
});

describe("childrenOf", () => {
  const types: MarketTypeBucket[] = ["todas", "apartamento", "casa"];
  const beds: MarketBedrooms[] = ["any", "0", "1", "2", "3", "4plus"];
  const docs: MarketSeriesDoc[] = [];
  for (const t of types)
    for (const b of beds) {
      docs.push(housingDoc("alquiler", "UYU", t, b, "d:montevideo", flat));
      docs.push(housingDoc("alquiler", "UYU", t, b, "b:montevideo:pocitos", flat));
      docs.push(housingDoc("alquiler", "USD", t, b, "d:montevideo", flat));
    }
  docs.push(housingDoc("venta", "UYU", "casa", "2", "d:montevideo", flat));
  const all = new Map(docs.map((d) => [d.key, d]));
  const keysOf = (parentKey: string) => childrenOf(all.get(parentKey)!, all).map((d) => d.key).sort();

  it("a department's todas/any cohort: the 10 type × bedroom cohorts, not the barrios", () => {
    const out = keysOf("alquiler|UYU|todas|any|d:montevideo");
    expect(out).toHaveLength(10);
    for (const k of out) {
      expect(k).toMatch(/^alquiler\|UYU\|(apartamento|casa)\|(0|1|2|3|4plus)\|d:montevideo$/);
    }
  });

  it("a fixed type splits by bedrooms; fixed bedrooms split by type; both fixed → none", () => {
    expect(keysOf("alquiler|UYU|apartamento|any|d:montevideo")).toEqual(
      ["0", "1", "2", "3", "4plus"].map((b) => `alquiler|UYU|apartamento|${b}|d:montevideo`).sort(),
    );
    expect(keysOf("alquiler|UYU|todas|2|b:montevideo:pocitos")).toEqual([
      "alquiler|UYU|apartamento|2|b:montevideo:pocitos",
      "alquiler|UYU|casa|2|b:montevideo:pocitos",
    ]);
    expect(keysOf("alquiler|UYU|casa|3|d:montevideo")).toEqual([]);
  });

  it("only the children present in the map", () => {
    const sparse = new Map([...all].filter(([k]) => !k.includes("|casa|")));
    expect(childrenOf(all.get("alquiler|UYU|todas|any|d:montevideo")!, sparse)).toHaveLength(5);
  });

  it("autos: all → every model (no year); model → its years; year → none", () => {
    const cars = [
      carDoc("all", flat),
      carDoc("m:toyota-hilux", flat),
      carDoc("m:toyota-hilux|y:2018", flat),
      carDoc("m:toyota-hilux|y:2019", flat),
      carDoc("m:vw-gol", flat),
      carDoc("m:vw-gol|y:2015", flat),
      carDoc("m:toyota-hilux-sw4", flat),
    ];
    const m = new Map(cars.map((d) => [d.key, d]));
    const k = (key: string) => childrenOf(m.get(key)!, m).map((d) => d.key).sort();
    expect(k("autos|USD|all")).toEqual(["autos|USD|m:toyota-hilux", "autos|USD|m:toyota-hilux-sw4", "autos|USD|m:vw-gol"]);
    expect(k("autos|USD|m:toyota-hilux")).toEqual(["autos|USD|m:toyota-hilux|y:2018", "autos|USD|m:toyota-hilux|y:2019"]);
    expect(k("autos|USD|m:toyota-hilux|y:2018")).toEqual([]);
  });
});
