import { describe, expect, it } from "vitest";
import { evolutionStatistics, preferredType, rowsOfType } from "../classes/evolution_stats";

// Las puntas reales de /evolution/brou/USD?period=6 el 3/12/2026: el primer día el eBROU sale antes
// que la pizarra y el último al revés.
const brou = [
  { date: "2026-06-03T03:00:00.000Z", type: "EBROU", buy: 39.65, sell: 41.05 },
  { date: "2026-06-03T03:00:00.000Z", type: "", buy: 39.15, sell: 41.55 },
  { date: "2026-12-03T03:00:00.000Z", type: "EBROU", buy: 40.25, sell: 41.65 },
  { date: "2026-12-03T03:00:00.000Z", type: "", buy: 39.75, sell: 42.15 },
];

describe("evolutionStatistics", () => {
  it("compara la misma serie en las dos puntas", () => {
    const stats = evolutionStatistics(brou);
    expect(stats.type).toBe("");
    expect(stats.sell!.current).toBe(42.15);
    expect(stats.sell!.change).toBeCloseTo(1.444, 3);
    expect(stats.buy!.change).toBeCloseTo(1.533, 3);
  });

  it("el mínimo, el máximo, el promedio y el conteo son de esa serie", () => {
    const stats = evolutionStatistics(brou);
    expect(stats.sell).toMatchObject({ min: 41.55, max: 42.15 });
    expect(stats.sell!.avg).toBeCloseTo(41.85, 6);
    expect(stats.buy).toMatchObject({ min: 39.15, max: 39.75 });
    expect(stats.totalDataPoints).toBe(2);
  });

  it("el orden de los tipos dentro del día no cambia nada", () => {
    expect(evolutionStatistics([brou[1], brou[0], brou[3], brou[2]])).toEqual(evolutionStatistics(brou));
  });

  it("con un solo tipo usa ése, y un precio en cero no cuenta", () => {
    const stats = evolutionStatistics([{ ...brou[0], sell: 0 }, brou[0], brou[2]]);
    expect(stats.type).toBe("EBROU");
    expect(stats.sell!.change).toBeCloseTo(1.4616, 3);
    expect(stats.totalDataPoints).toBe(3);
  });

  it("sin precios no inventa cifras", () => {
    expect(evolutionStatistics([{ buy: 0, sell: 0 }])).toMatchObject({ buy: null, sell: null });
  });
});

describe("preferredType y rowsOfType", () => {
  it("mostrador, después BILLETE, después el resto", () => {
    expect(preferredType([{ type: "CABLE" }, { type: "BILLETE" }, { type: "PROMED.FONDO" }])).toBe("BILLETE");
    expect(preferredType([{ type: "INTERBANCARIO" }, { type: null }])).toBe("");
  });

  it("null, undefined y vacío son el mismo tipo", () => {
    expect(rowsOfType([{ type: null }, {}, { type: "" }, { type: "EBROU" }], "")).toHaveLength(3);
  });
});
