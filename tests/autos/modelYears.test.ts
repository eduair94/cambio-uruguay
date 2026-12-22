import { describe, expect, it } from "vitest";
import { dropImpossibleYears } from "../../classes/autos/modelYears";
import type { CarListing } from "../../classes/autos/types";

const now = new Date("2026-12-22T12:00:00Z");
const car = (key: string, year: number, km: number | null) =>
  ({ key, year, km, source: "mercadolibre", marketSlug: "bmw-320" }) as unknown as CarListing;

describe("a car driven before it existed", () => {
  it("leaves the catalogue: next year's model with the mileage of a used car", () => {
    const { kept, dropped } = dropImpossibleYears([car("e21", 2027, 50_000), car("chevette", 2027, 145_000), car("nuevo", 2027, 1_200), car("sin-km", 2027, null)], now);
    expect(dropped.map((listing) => listing.key)).toEqual(["e21", "chevette"]);
    expect(kept.map((listing) => listing.key)).toEqual(["nuevo", "sin-km"]);
  });

  it("keeps this year's hard-driven cars and says nothing about older ones", () => {
    const { dropped } = dropImpossibleYears([car("flota", 2026, 77_000), car("taxi", 2020, 480_000)], now);
    expect(dropped).toEqual([]);
  });
});
