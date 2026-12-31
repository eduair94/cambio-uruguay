import { describe, expect, it } from "vitest";
import { foodNotes } from "../../classes/locales/kitchen";
import { placedShops, type ShopRent } from "../../classes/locales/offers";
import type { NicheDirectory } from "../../classes/negocios/nichos/build";
import { buildFoodPremises } from "../../classes/negocios/nichos/comida";
import { incomeOf } from "../../classes/negocios/nichos/income";
import { loadPopulation } from "../../classes/negocios/nichos/population";
import type { NicheZone } from "../../classes/negocios/nichos/types";
import { buildLocationModel, type FoodPlace } from "../../classes/negocios/nichos/ubicacion";
import { zoneOf } from "../../classes/negocios/nichos/zones";

describe("foodNotes", () => {
  it.each([
    ["Local comercial, no apto gastronomía", "no"],
    ["Local en Cordón. No se permite rubro gastronómico", "no"],
    ["Alquiler de local, todo destino excepto gastronomía", "no"],
    ["Ex pizzería en Pocitos", "hecha"],
    ["Local con cámara de grasa y vidriera", "hecha"],
    ["Local para restaurante con campana de extracción", "hecha"],
    ["Local ideal para cafetería", "apta"],
    ["Local apto gastronomía", "apta"],
    ["Local comercial 60 m2 en Centro", null],
    // Una casa con campana de cocina no fue un local de comida.
    ["Casa comercial con campana de cocina", null],
    // Lo que falta o se podría hacer no está hecho.
    ["Local en Centro. No tiene cocina industrial", null],
    ["Local en Centro. No cuenta con cámara de grasa", null],
    ["Local con posibilidad de instalar cocina industrial", null],
    ["Sin ducto de extracción. Ideal cafetería", "apta"],
    ["Ideal para restaurante, con cocina industrial", "hecha"],
    ["Local en perfecto estado con cocina industrial", "hecha"],
    ["Local apto gastronomía con cocina industrial", "hecha"],
    ["Local apto para cocina industrial", null],
    ["Rubro gastronómico no excluyente", "apta"],
  ])("%s → %s", (text, kitchen) => {
    expect(foodNotes(text).kitchen).toBe(kitchen);
  });
  it("lee la descripción, y el «no» gana", () => {
    expect(foodNotes("Local en Centro", "Ideal para restaurante. No apto gastronomía.").kitchen).toBe("no");
  });
  it("separa la llave de las llaves", () => {
    expect(foodNotes("Se vende llave de local gastronómico").key).toBe(true);
    expect(foodNotes("Local sin cobro de llave").key).toBe(false);
    expect(foodNotes("Entrega de llaves inmediata").key).toBe(false);
  });
  it("saca los de adentro de una galería, no los de la boca", () => {
    expect(foodNotes("Local en galería").indoors).toBe(true);
    expect(foodNotes("Local en boca de galería").indoors).toBe(false);
    // El piso de la descripción puede ser el del depósito.
    expect(foodNotes("Local a la calle", "Con depósito en primer piso").indoors).toBe(false);
    expect(foodNotes("Oficina o local en primer piso").indoors).toBe(true);
    expect(foodNotes("Local en planta baja y primer piso").indoors).toBe(false);
  });
});

const population = loadPopulation();
const zones: NicheZone[] = population.units.flatMap((unit, index) => {
  const zone = zoneOf(unit);
  if (!zone) return [];
  const [home] = population.cells.filter(cell => cell.unit === index).sort((a, b) => b.people - a.people);
  return [{ ...zone, population: unit.population, lat: home.lat, lng: home.lng, income: incomeOf(zone.id) } as unknown as NicheZone];
});
const pocitos = zones.find(({ id }) => id === "pocitos")!;
/** Metros al norte de Pocitos. */
const north = (meters: number) => ({ lat: pocitos.lat + meters / 111_320, lng: pocitos.lng });
const rent = (over: Partial<ShopRent>): ShopRent => ({ key: "a", title: "Local comercial en Pocitos", department: "Montevideo", name: "Pocitos", ...north(0), zone: null, priceUyu: 40_000, area: 50, image: null, ...over });
/** Los que hacen falta para saber cuánto se pide: sin punto en el mapa, así que no se publican. */
const market = Array.from({ length: 150 }, (_, i) => rent({ key: `m${i}`, lat: null, lng: null, area: 30 + (i % 10) * 10, priceUyu: 800 * (30 + (i % 10) * 10) + i * 20 }));

/** Donde vive más gente hay más opiniones. */
const crowded = [...population.cells].sort((a, b) => b.people - a.people).filter((_, i) => i % 9 === 0).slice(0, 1_800);
const KINDS = ["restaurantes", "pizzerias", "cafeterias", "heladerias", "bares", "sushi"];
const directories = KINDS.map((key, k): NicheDirectory => ({
  key,
  sweptAt: "2026-12-30T05:00:00.000Z",
  entries: crowded.filter((_, i) => i % KINDS.length === k).map((cell, i) => ({ placeId: `${key}${i}`, lat: cell.lat, lng: cell.lng, barrio: null, department: "", address: "", rating: 4.5, reviews: Math.round(cell.people), hours: null })),
}) as unknown as NicheDirectory);
const build = (rents: ShopRent[], over: Partial<Parameters<typeof buildFoodPremises>[0]> = {}) => buildFoodPremises({ directories, population, rents: [...market, ...rents], sales: [], zones, now: new Date("2026-12-31T00:00:00Z"), ...over });

describe("placedShops", () => {
  it("deja los que tienen punto y un precio de local, del más conveniente al menos", () => {
    const shops = placedShops({
      population,
      zones,
      sales: [],
      rents: [
        ...market,
        rent({ key: "caro", priceUyu: 52_000 }),
        rent({ key: "barato", priceUyu: 32_000 }),
        rent({ key: "medio", priceUyu: 40_000, description: "Ideal para cafetería" }),
        rent({ key: "repetido", priceUyu: 40_000 }),
        rent({ key: "sin-punto", lat: null, lng: null, priceUyu: 41_000 }),
        rent({ key: "relleno", priceUyu: 1 }),
      ],
    });
    expect(shops.map(({ key }) => key)).toEqual(["barato", "medio", "caro"]);
    expect(shops[1]).toMatchObject({ zone: "pocitos", op: "alquiler", text: "Ideal para cafetería" });
  });
});

describe("buildFoodPremises", () => {
  const cafe = rent({ key: "si", area: 90, priceUyu: 70_000, description: "Ideal para cafetería" });
  // Aprender las cuadras lleva un rato: todos los casos van en una sola foto.
  const found = build([
    cafe,
    rent({ key: "no", area: 60, description: "No apto gastronomía" }),
    rent({ key: "galeria", area: 70, title: "Local en galería" }),
    rent({ key: "chico", area: 12, priceUyu: 12_000 }),
    rent({ key: "caro", priceUyu: 45_000 }),
    rent({ key: "barato", priceUyu: 42_000, ...north(40) }),
    rent({ key: "lejos", priceUyu: 43_000, ...north(300) }),
  ])!;
  const premise = found.premises.find(({ key }) => key === "si")!;

  it("saca los que no aceptan comida, los de galería y los de otro tamaño, y dice cuántos", () => {
    expect(found.premises.map(({ key }) => key).sort()).toEqual(["barato", "lejos", "si"]);
    expect(found.excluded).toEqual({ forbidden: 1, indoors: 1 });
  });
  it("cuenta lo que hay alrededor de cada local", () => {
    expect(found.rubros).toEqual(KINDS);
    expect(premise).toMatchObject({ zone: "pocitos", m2: 90, price: 70_000, kitchen: "apta" });
    expect(premise).not.toHaveProperty("text");
    expect(premise.around.people).toBeGreaterThan(10_000);
    expect(premise.around.boardings).toBeGreaterThan(0);
    expect(premise.rivals).toHaveLength(KINDS.length);
    expect(premise.demand).toHaveLength(KINDS.length);
  });
  it("cada local tiene su dirección, y no cambia si salen otros", () => {
    expect(new Set(found.premises.map(({ id }) => id)).size).toBe(3);
    expect(build([cafe])!.premises.map(({ id }) => id)).toEqual([premise.id]);
  });
  it("no publica con pocos tipos o pocos locales leídos", () => {
    expect(build([cafe], { directories: directories.slice(0, 4) })).toBeNull();
    expect(build([cafe], { directories: directories.map(one => ({ ...one, entries: one.entries.slice(0, 100) })) })).toBeNull();
  });
});

describe("buildLocationModel", () => {
  const places = crowded.map((cell, i): FoodPlace => ({ rubro: KINDS[i % 2], lat: cell.lat, lng: cell.lng, reviews: Math.round(cell.people), income: 100 }));
  const model = buildLocationModel({ places, shops: [], homes: population.cells });
  const montevideo = crowded.filter(cell => cell.lat < -34.85 && cell.lng > -56.25 && cell.lng < -56.05);
  it("aprende que donde hay más gente se junta más", () => {
    expect(model.check.metro.ratio).toBeGreaterThan(1.2);
    const [busy, quiet] = [montevideo[0], montevideo[montevideo.length - 1]].map(point => model.demand(point)(KINDS[0])!);
    expect(busy).toBeGreaterThan(quiet);
  });
  it("no opina de un tipo que no vio ni inventa ómnibus en el interior", () => {
    expect(model.demand(pocitos)("sushi")).toBeNull();
    expect(model.around(zones.find(({ id }) => id === "salto")!).boardings).toBeNull();
  });
});
