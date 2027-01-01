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
  describe("qué versión registrada es, con títulos reales del directorio", () => {
    const row = (name: string, kwh: number, km: number): CareElectricVersion => ({ name, kwh, km });
    const MODELS = new Map([
      ["bmw-ix3", registered(row("iX3 40", 87, 600), row("iX3 50 xDrive", 113, 745), row("iX3 M Sport G08 41DU", 80, 435))],
      ["byd-seagull", registered(row("Seagull GS PLUS", 30, 220), row("Seagull GSi 380", 38, 380), row("Seagull GLi 300", 29, 300))],
      ["dongfeng-vigo", registered(row("Vigo Pro E2+", 51, 411), row("VIGO 471", 51, 411), row("VIGO PRO E2", 45, 361))],
      ["tesla-model-3", registered(row("Model 3 Premium Long Range AWD", 85, 796), row("Model 3 Performance AWD", 85, 690), row("Model 3 RWD", 62, 572), row("Model 3 Premium RWD", 62, 594))],
      ["omoda-5-ev", registered(row("OMODA 5 EV COMFORT", 61, 505), row("OMODA 5 EV LUXURY", 61, 505))],
      ["omoda-e5", registered(row("OMODA E5 EV FL LUXURY", 59, 505), row("OMODA E5 EV FL LUXURY STD RANGE", 51, 422))],
      ["byd-yuan-plus", registered(row("YUAN PLUS EV LUX", 61, 480), row("YUAN PLUS EV GL", 50, 410))],
      ["avatr-11", registered(row("AVATR 11 RWD", 92, 575), row("AVATR 11 AWD Pro", 118, 625), row("AVATR 11 AWD Max", 118, 625))],
    ]);
    it.each([
      ["bmw-ix3", "Bmw Ix3 0.0 40 Sdrive M Sport (82,6 Kwh)", 600],
      ["byd-seagull", "Byd Seagull Ev300 Gli (30,00 Kwh) 2027 0km", 300],
      ["byd-seagull", "Byd Seagull 0.0 Gsi Ev 380", 380],
      ["byd-seagull", "Byd Seagull Gs 400 2024", null],
      ["byd-seagull", "Byd Seagull Gs 2026 0km", null],
      ["dongfeng-vigo", "Dongfeng Vigo E2+ 2026 0km", 411],
      ["dongfeng-vigo", "Dongfeng Vigo E2 Plus 0km", 411],
      ["dongfeng-vigo", "Dongfeng Vigo E2 0km", 361],
      ["tesla-model-3", "Tesla Model 3 Premium Standard Range", null],
      ["tesla-model-3", "Tesla Model 3 Premium Long Range", 796],
      ["omoda-5-ev", "Nuevo Omoda 5 Ev 2027 0km", 505],
      ["omoda-e5", "Omoda E5 0.0 Luxury Std 350 (50 Kwh)", 422],
      ["byd-yuan-plus", "Byd Yuan Plus Luxury 2027 0km", 480],
      ["avatr-11", "Avatr 11 AWD 5 asientos", 625],
    ])("%s · %s → %s", (marketSlug, title, km) => {
      expect(ev(car({ marketSlug, title, year: 2026 }), MODELS)?.range?.km ?? null).toBe(km);
    });
  });
  it("la potencia de carga no es la batería", () => {
    expect(ev(car({}, {}, "Carga rapida de 80 kWh. Bateria de 45 kWh."))?.battery).toEqual({ kwh: 45, basis: "advert" });
    expect(ev(car({}, {}, "Soporta carga DC hasta 120 kWh"))).toBeUndefined();
  });
  it("una cifra que no puede ser la de este auto no se publica", () => {
    expect(ev(car({}, { "Autonomia de la batería": "800 km" }), GEOMETRY)?.range).toMatchObject({ km: 395, basis: "model" });
    expect(ev(car({}, {}, "Recupera 200 km en 15 minutos de carga"))).toBeUndefined();
    expect(ev(car({}, {}, "Consumo 15 kWh/100 km, cargador de 22 kWh"))).toBeUndefined();
  });
  it("una cifra que ninguna versión da se compara con la versión que el título nombra", () => {
    const macan = new Map([["porsche-macan", registered({ name: "MACAN 4 ELECTRIC", km: 624, kwh: 99 }, { name: "MACAN GTS ELECTRIC (ELECTRIC)", km: 513, kwh: 94 },
      { name: "MACAN 4S ELECTRIC", km: 619, kwh: 99 }, { name: "Macan Electric", km: 654, kwh: 99 }, { name: "MACAN TURBO (ELECTRIC)", km: 616, kwh: 99 })]]);
    const four = (km: string) => ev(car({ marketSlug: "porsche-macan", title: "Porsche Macan 0.0 4 Electric" }, { "Autonomia de la batería": km }), macan)?.range;
    expect(four("800 km")).toEqual({ km: 624, basis: "version", cycle: null });
    expect(four("700 km")).toMatchObject({ km: 700, basis: "advert" });
    // 480 es de otra versión registrada: el título pudo nombrar mal la suya.
    expect(ev(yuan({ title: "Byd Yuan Plus Gl" }, { "Autonomia de la batería": "480 km" }), YUAN)?.range).toMatchObject({ km: 480, basis: "advert" });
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
