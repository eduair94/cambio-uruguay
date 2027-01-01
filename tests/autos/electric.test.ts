import { describe, expect, it } from "vitest";
import type { CareElectric, CareElectricVersion } from "../../classes/autos/care/electric";
import { attachElectric } from "../../classes/autos/electric";
import type { CarListing } from "../../classes/autos/types";

const car = (over: Partial<CarListing> = {}, specs: Record<string, string> = {}, description = ""): CarListing => ({
  key: "ml-MLU1", fuel: "electrico", marketSlug: "geely-geometry-e", title: "Geely Geometry E", year: 2025, sellerId: "1", trimLabel: null,
  detail: { specs, description, readAt: "2026-12-31" }, ...over,
} as unknown as CarListing);
const registered = (...list: CareElectricVersion[]): CareElectric => {
  const kwh = list.flatMap(version => version.kwh ?? []);
  const km = list.map(version => version.km);
  return {
    minKwh: kwh.length ? Math.min(...kwh) : null, maxKwh: kwh.length ? Math.max(...kwh) : null,
    minKm: Math.min(...km), maxKm: Math.max(...km), versions: list.length, readAt: "2026-12-31", list,
  };
};
const GEOMETRY = new Map([["geely-geometry-e", registered({ name: "GEOMETRY E", kwh: 39, km: 395 })]]);
const YUAN = new Map([["byd-yuan-plus", registered({ name: "YUAN PLUS EV LUX", kwh: 61, km: 480 }, { name: "YUAN PLUS EV GL", kwh: 45, km: 300 })]]);
const yuan = (over: Partial<CarListing> = {}, specs: Record<string, string> = {}, description = "") =>
  car({ marketSlug: "byd-yuan-plus", title: "Byd Yuan Plus", ...over }, specs, description);
const ev = (listing: CarListing, official: Map<string, CareElectric> = new Map()) => attachElectric([listing], official)[0]!.ev;

describe("attachElectric", () => {
  it("lo que dice el aviso manda, con su ciclo si lo escribe", () => {
    expect(ev(car({}, { "Autonomia de la batería": "380 km", "Tipo de cargador": "Tipo 2 / CCS2", "Tiempo de carga": "30 m" }, "Autonomía 380 km NEDC"), GEOMETRY))
      .toEqual({ range: { km: 380, basis: "advert", cycle: "NEDC" }, battery: { kwh: 39, basis: "model" }, connectors: ["tipo2", "ccs2"], charge: { minutes: 30, speed: "fast" } });
  });
  it("sin cifra en el aviso, la registrada del modelo", () => {
    expect(ev(car(), GEOMETRY)).toMatchObject({ range: { km: 395, basis: "model", cycle: null }, battery: { kwh: 39, basis: "model" } });
  });
  it("con versiones muy distintas: la que el título nombra, o ninguna", () => {
    expect(ev(yuan({ title: "Byd Yuan Plus Lux" }), YUAN)?.range).toEqual({ km: 480, basis: "version", cycle: null });
    expect(ev(yuan(), YUAN)).toBeUndefined();
  });
  it("la batería que escribe el aviso elige la versión", () => {
    expect(ev(yuan({}, {}, "Batería de 60,5 kWh"), YUAN)).toMatchObject({ range: { km: 480, basis: "version" }, battery: { kwh: 60.5, basis: "advert" } });
  });
  it("una cifra que no puede ser la de este auto no se publica", () => {
    expect(ev(car({}, { "Autonomia de la batería": "800 km" }), GEOMETRY)?.range).toMatchObject({ km: 395, basis: "model" });
    expect(ev(car({}, {}, "Recupera 200 km en 15 minutos de carga"))).toBeUndefined();
    expect(ev(car({}, {}, "Consumo 15 kWh/100 km, cargador de 22 kWh"))).toBeUndefined();
  });
  it("una generación anterior no lleva la cifra del 0 km de hoy", () => {
    expect(ev(car({ year: 2019 }), GEOMETRY)).toBeUndefined();
  });
  it("lo que coinciden en decir otros dos vendedores, sólo si son dos", () => {
    const say = (key: string, sellerId: string) => car({ key, sellerId }, { "Autonomia de la batería": "380 km" });
    const silent = car({ key: "x", sellerId: "9" });
    expect(attachElectric([say("a", "1"), say("b", "2"), silent])[2]!.ev?.range).toEqual({ km: 380, basis: "sellers", cycle: null });
    expect(attachElectric([say("a", "1"), say("b", "1"), silent])[2]!.ev).toBeUndefined();
  });
  it("ni un naftero ni un híbrido mal rotulado", () => {
    const specs = { "Autonomia de la batería": "380 km" };
    expect(ev(car({ fuel: "nafta" }, specs))).toBeUndefined();
    expect(ev(car({ title: "Byd Song Plus Dm-i Híbrido" }, specs))).toBeUndefined();
  });
});
