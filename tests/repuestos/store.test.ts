import { describe, expect, it } from "vitest";
import { buildCarDictionary } from "../../classes/autos/catalog/dictionary";
import { vehiclesForParts, type VehicleCard } from "../../classes/repuestos/sources/vehicles";
import { planPartWrites } from "../../classes/repuestos/store";
import type { CarPartListing } from "../../classes/repuestos/types";

const row = (listingId: string, contentHash: string) => ({ listingId, contentHash }) as CarPartListing;

describe("planPartWrites", () => {
  it("rewrites only what changed and what is new", () => {
    const plan = planPartWrites(new Map([["gil-1", "a"], ["gil-2", "b"]]), [row("gil-1", "a"), row("gil-2", "B"), row("gil-3", "c")]);
    expect(plan.unchanged).toEqual(["gil-1"]);
    expect(plan.changed.map(item => item.listingId)).toEqual(["gil-2", "gil-3"]);
  });
  it("an advert read twice in the same batch is written once", () => {
    expect(planPartWrites(new Map(), [row("gil-1", "a"), row("gil-1", "b")]).changed).toEqual([row("gil-1", "b")]);
  });
});

describe("vehiclesForParts", () => {
  const car = (brand: string, model: string) => ({ source: "mercadolibre" as const, brandId: brand, brand, modelId: `${brand}-${model}`, model });
  const dictionary = buildCarDictionary([car("Hyundai", "Accent"), car("Honda", "Civic"), car("Suzuki", "Alto")], []);
  const card = (over: Partial<VehicleCard>): VehicleCard => ({
    id: "1788692275787555", title: "Hyundai Accent 2011 por partes", city: "Progreso, Canelones, Uruguay", picture: "https://scontent.fbcdn.net/a.jpg", isSold: false, isPending: false, ...over,
  });
  it("publishes a car the directory knows, with its department and without a price", () => {
    expect(vehiclesForParts([card({})], [], dictionary)).toEqual([expect.objectContaining({
      kind: "vehiculo", source: "facebook", sourceId: "1788692275787555", department: "Canelones", price: null, sellerName: null,
      url: "https://www.facebook.com/marketplace/item/1788692275787555/",
    })]);
  });
  it.each([
    ["a motorbike", { title: "Vendo honda tornado por partes" }], ["nothing named", { title: "Vendo por partes" }], ["already sold", { isSold: true }],
    ["a buyer", { title: "Compro Hyundai Accent para repuestos" }], ["a car for sale", { title: "Hyundai Accent 2011 impecable" }],
  ])("leaves out %s", (_, over) => expect(vehiclesForParts([card(over)], [], dictionary)).toEqual([]));
  it("takes the Mercado Libre adverts too", () => {
    const listing = { id: "MLU1", source: "mercadolibre", title: "Suzuki Alto Chocado Solamente Por Partes", url: "https://auto.mercadolibre.com.uy/MLU-1", image: null, department: null };
    expect(vehiclesForParts([], [listing, { ...listing, id: "x", source: "facebook" }], dictionary)).toHaveLength(1);
  });
});
