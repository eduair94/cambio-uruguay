import { describe, expect, it } from "vitest";
import { buildNiches, streetOf, verdictOf, type NicheBusiness } from "../../classes/negocios/nichos/build";
import { hasIncome, incomeOf } from "../../classes/negocios/nichos/income";
import { expectations } from "../../classes/negocios/nichos/model";
import { kmBetween, nearby } from "../../classes/negocios/nichos/near";
import { loadPopulation, type PopulationCell, type PopulationUnit } from "../../classes/negocios/nichos/population";
import { zoneOf } from "../../classes/negocios/nichos/zones";
import type { ShopRent } from "../../classes/locales/offers";
import { INE_DISPLAY_NAMES } from "../../classes/propertyzones/names";

describe("la población", () => {
  const { units, cells } = loadPopulation();

  it("suma lo que dice el censo", () => {
    expect(units).toHaveLength(679);
    // De los 3.344.474 que viven en un barrio o una localidad, faltan los 941 de parajes sin ninguna celda habitada.
    expect(units.reduce((sum, unit) => sum + unit.population, 0)).toBe(3_343_533);
    const people = cells.reduce((sum, cell) => sum + cell.people, 0);
    expect(Math.abs(people / 3_343_533 - 1)).toBeLessThan(0.02);
  });
  it("pone a la gente donde vive", () => {
    const center = (code: string) => {
      const own = cells.filter(cell => units[cell.unit].code === code);
      const total = own.reduce((sum, cell) => sum + cell.people, 0);
      return { lat: own.reduce((sum, cell) => sum + cell.lat * cell.people, 0) / total, lng: own.reduce((sum, cell) => sum + cell.lng * cell.people, 0) / total };
    };
    expect(kmBetween(center("b08"), { lat: -34.912, lng: -56.151 })).toBeLessThan(0.8); // Pocitos
    expect(kmBetween(center("15120"), { lat: -31.388, lng: -57.95 })).toBeLessThan(2); // Salto
  });
  it("da un nombre y una dirección propios a cada zona", () => {
    const zones = units.flatMap(unit => zoneOf(unit) ?? []);
    expect(zones).toHaveLength(140);
    expect(zones.filter(zone => zone.kind === "barrio").map(zone => zone.name).sort()).toEqual(Object.values(INE_DISPLAY_NAMES).sort());
    expect(new Set(zones.map(zone => zone.id)).size).toBe(140);
    expect(zoneOf({ code: "15120", population: 112_527 })).toEqual({ id: "salto", name: "Salto", department: "Salto", kind: "ciudad", city: "Salto" });
    expect(zoneOf({ code: "03732", population: 20_936 })?.city).toBe("Ciudad de la Costa");
    expect(zoneOf({ code: "99999", population: 4_999 })).toBeNull();
    expect(() => zoneOf({ code: "99999", population: 5_000 })).toThrow("99999");
    // El ingreso de cada una está escrito a mano: una que falte valdría 100 sin avisar.
    expect(zones.filter(zone => !hasIncome(zone.id))).toEqual([]);
  });
});

describe("near", () => {
  const points = Array.from({ length: 400 }, (_, i) => ({ id: i, lat: -34.9 + (i % 20) * 0.004, lng: -56.2 + Math.floor(i / 20) * 0.004 }));
  const center = { lat: -34.861, lng: -56.159 };
  it("encuentra los mismos que mirar uno por uno", () => {
    const slow = points.filter(point => kmBetween(center, point) <= 1.5).map(point => point.id);
    expect(slow.length).toBeGreaterThan(20);
    expect(nearby(points).within(center, 1.5).map(({ item }) => item.id).sort((a, b) => a - b)).toEqual(slow);
  });
  it("da el más cercano, o null si está más lejos", () => {
    const best = points.reduce((one, other) => (kmBetween(center, other) < kmBetween(center, one) ? other : one));
    expect(nearby(points).nearest(center, 3)?.item.id).toBe(best.id);
    expect(nearby(points).nearest({ lat: -30, lng: -56 }, 3)).toBeNull();
  });
});

describe("expectations", () => {
  // Diez veces más gente, diez veces más negocios; la última zona tiene la mitad de los que le tocan.
  const people = [1, 2, 3, 4, 5, 6, 8, 10, 12, 15, 20, 10];
  const counts = people.map((value, i) => (i === people.length - 1 ? 20 : value * 4));
  const found = expectations(people.map(value => [Math.log(value)]), counts);
  it("aprende de las otras zonas, no de la propia", () => {
    expect(found[found.length - 1].expected).toBeCloseTo(40, 0);
    expect(found[found.length - 1].score).toBeLessThan(-2);
  });
  it("no inventa huecos donde todo está en su lugar", () => {
    expect(Math.max(...found.slice(0, -1).map(one => Math.abs(one.score)))).toBeLessThan(1);
  });
});

describe("verdictOf", () => {
  const zone = { count: 2, expected: 8, score: -1.4, around: 6_000, own: 7_000, typical: 2_000 };
  it.each([
    ["hueco", {}],
    ["hueco", { around: null, own: null }],
    ["posible", { score: -0.7 }],
    ["vecinos", { around: 1_500 }],
    ["vecinos", { around: 1_500, own: null }],
    ["posible", { around: 1_500, own: 1_500 }], // un pueblo sin nadie al lado
    ["parejo", { score: -0.4 }],
    ["parejo", { count: 0, expected: 0.8, score: -1.1 }],
    ["lleno", { count: 20, score: 1.2 }],
  ])("%s", (verdict, change) => expect(verdictOf({ ...zone, ...change })).toBe(verdict));
});

describe("streetOf", () => {
  it.each([
    ["Av. Italia 2525, 11600 Montevideo, Departamento de Montevideo, Uruguay", "Av. Italia 2525"],
    ["José Ellauri y Solano García, Montevideo", "José Ellauri y Solano García"],
    ["4VXH+8J Rivera, Departamento de Rivera, Uruguay", null],
    ["Rivera, Departamento de Rivera, Uruguay", null],
    [null, null],
  ])("%s", (address, street) => expect(streetOf(address)).toBe(street));
});

describe("buildNiches", () => {
  // Quince pueblos iguales de 10.000 vecinos en una manzana de 5 × 5 celdas; al último le faltan todas las farmacias menos una.
  const codes = ["02020", "04020", "05320", "06020", "07320", "08220", "09220", "10020", "11120", "12320", "13020", "14320", "15120", "17220", "18020"];
  const units: PopulationUnit[] = codes.map(code => ({ code, name: "", department: "", population: 10_000 }));
  const home = (town: number) => ({ lat: -31 - town * 0.2, lng: -56 });
  const cells: PopulationCell[] = units.flatMap((_, unit) =>
    Array.from({ length: 25 }, (__, i) => ({ unit, people: 400, lat: home(unit).lat + Math.floor(i / 5) * 0.002, lng: home(unit).lng + (i % 5) * 0.002 }))
  );
  let places = 0;
  const business = (town: number, over: Partial<NicheBusiness> = {}): NicheBusiness => ({
    placeId: `lugar-${places++}`,
    ...home(town),
    barrio: null,
    department: "Salto",
    address: "Artigas 100, Salto",
    rating: 4,
    reviews: 10,
    hours: { open24: false, saturday: true, sunday: false, late: false, readAt: "2026-12-30" },
    ...over,
  });
  const each = (count: (town: number) => number) => codes.flatMap((_, town) => Array.from({ length: count(town) }, () => business(town)));
  const last = codes.length - 1;
  const hairdressers = { key: "peluquerias", sweptAt: "2026-12-30", entries: each(() => 20).map(entry => ({ ...entry, address: null })) };
  const shop = (town: number, over: Partial<ShopRent> = {}): ShopRent => ({ ...home(town), key: `local-${town}`, title: "Local comercial", department: "Salto", name: null, zone: null, priceUyu: 20_000, area: 40, image: null, ...over });
  // Ocho por pueblo: de 30 a 65 m² y a $ 500 el m².
  const rents = codes.flatMap((_, town) => Array.from({ length: 8 }, (__, i) => shop(town, { key: `local-${town}-${i}`, area: 30 + i * 5, priceUyu: 500 * (30 + i * 5) })));
  const market = { premises: rents, sales: [], usdUyu: 40 };
  const snapshot = buildNiches({
    directories: [
      { key: "farmacias", sweptAt: "2026-12-30", entries: each(town => (town === last ? 1 : 6)) },
      // Uno en la ruta, lejos de todos: no es de ningún pueblo.
      { key: "gomerias", sweptAt: "2026-12-30", entries: [...each(town => (town === last ? 0 : 4)), business(0, { lat: -31.1 })] },
      hairdressers,
    ],
    population: { units, cells },
    ...market,
    premises: [
      ...rents.map((row, i) => (row.lat === home(last).lat ? { ...row, name: i % 2 ? "Centro" : "Tacuarembó" } : row)),
      shop(last, { name: "Ruta 5, km 390", priceUyu: 900_000, area: 2_000 }),
      shop(0, { lat: null, lng: null, priceUyu: 1 }),
    ],
    now: new Date("2026-12-30T12:00:00Z"),
  });
  const cell = (rubro: string, zone: string) => snapshot.cells.find(one => one.rubro === rubro && one.zone === zone)!;

  it("marca el hueco del pueblo que tiene de menos y ninguno en los demás", () => {
    expect(cell("farmacias", "tacuarembo")).toMatchObject({ count: 1, verdict: "hueco", hours: { known: 1, saturday: 1, sunday: 0, late: 0 }, rating: null });
    expect(cell("farmacias", "tacuarembo").expected).toBeGreaterThan(4);
    expect(snapshot.cells.filter(one => one.zone !== "tacuarembo" && one.verdict !== "parejo")).toEqual([]);
    expect(cell("farmacias", "salto").rating).toBe(4);
  });
  it("dice dónde la ley no deja abrir otra farmacia", () => {
    expect(cell("farmacias", "salto").blocked).toBe(true); // 1.666 habitantes por farmacia
    expect(cell("farmacias", "tacuarembo")).not.toHaveProperty("blocked"); // con una sola, el límite no rige
    expect(cell("gomerias", "salto")).not.toHaveProperty("blocked");
  });
  it("encuentra el punto con vecinos sin ninguno cerca", () => {
    expect(cell("gomerias", "tacuarembo")).toMatchObject({ count: 0, around: null, far: 100, verdict: "hueco" });
    expect(snapshot.spots).toHaveLength(1);
    expect(snapshot.spots[0]).toMatchObject({ rubro: "gomerias", zone: "tacuarembo", people: 10_000, commerce: 21, street: "Artigas 100" });
  });
  it("no cuenta lo que está en la ruta y dice cómo llaman a la zona los avisos", () => {
    expect(snapshot.rubros.find(one => one.rubro === "gomerias")).toMatchObject({ count: 56, perBusiness: 2_679, sundayShare: 0 });
    expect(snapshot.zones.find(zone => zone.id === "tacuarembo")).toMatchObject({ commerce: 21, premises: { count: 9, names: ["Centro", "Tacuarembó"] } });
    expect(snapshot.zones.find(zone => zone.id === "salto")?.premises).toEqual({ count: 8, names: [] });
  });
  it("dice cuánto piden por el m² y no inventa una venta que nadie leyó", () => {
    const { rent, sale, income } = snapshot.zones.find(zone => zone.id === "salto")!;
    expect(rent).toEqual({ perM2: 500, sample: 8 });
    expect(sale).toBeNull();
    expect(snapshot.prices.sale).toBeNull();
    expect(income).toBe(incomeOf("salto"));
    expect(snapshot.offers.every(offer => offer.op === "alquiler" && offer.against === 0)).toBe(true);
  });
  it("sólo dice que cubren cerca si hay algo cerca", () => {
    // El último tiene una de las cuatro que tienen los demás. En el segundo caso le abren cinco a 900 m, del otro lado del límite.
    const beside = (extra: NicheBusiness[]) =>
      buildNiches({
        directories: [{ key: "gomerias", sweptAt: "2026-12-30", entries: [...each(town => (town === last ? 1 : 6)), ...extra] }, hairdressers],
        population: {
          units: [...units, { code: "15900", name: "", department: "", population: 100 }],
          cells: [...cells, { unit: units.length, people: 100, lat: home(last).lat + 0.0081, lng: home(last).lng }],
        },
        ...market,
        now: new Date("2026-12-30T12:00:00Z"),
      }).cells.find(one => one.rubro === "gomerias" && one.zone === "tacuarembo")!.verdict;
    expect(beside([])).toBe("hueco");
    expect(beside(Array.from({ length: 8 }, () => business(last, { lat: home(last).lat + 0.0081 })))).toBe("vecinos");
  });
  it("no propone un punto donde la ley no deja abrir", () => {
    // Un barrio de 6.000 a 5 km del centro no tiene farmacia, pero la ciudad ya tiene seis.
    const far = { lat: home(0).lat, lng: home(0).lng + 0.05 };
    const spotsWith = (key: string) =>
      buildNiches({
        directories: [{ key, sweptAt: "2026-12-30", entries: each(() => 6) }, { ...hairdressers, entries: [...hairdressers.entries, ...Array.from({ length: 4 }, () => business(0, far))] }],
        population: { units: units.map((unit, i) => (i ? unit : { ...unit, population: 16_000 })), cells: [...cells, { unit: 0, people: 6_000, ...far }] },
        ...market,
        now: new Date("2026-12-30T12:00:00Z"),
      }).spots.filter(one => one.rubro === key).length;
    expect(spotsWith("gomerias")).toBe(1);
    expect(spotsWith("farmacias")).toBe(0);
  });
  it("cuenta una vez al que está en dos rubros", () => {
    const pizzerias = each(town => (town === last ? 1 : 4));
    const twice = buildNiches({
      directories: [
        { key: "pizzerias", sweptAt: "2026-12-30", entries: pizzerias },
        { key: "bares", sweptAt: "2026-12-30", entries: [...pizzerias, ...each(() => 1)] },
      ],
      population: { units, cells },
      ...market,
      now: new Date("2026-12-30T12:00:00Z"),
    });
    expect(twice.zones.find(zone => zone.id === "salto")!.commerce).toBe(5);
    expect(twice.cells.find(one => one.rubro === "bares" && one.zone === "salto")!.count).toBe(5);
  });
  it("no propone un punto sin comercio alrededor", () => {
    const alone = buildNiches({
      directories: [
        { key: "farmacias", sweptAt: "2026-12-30", entries: each(() => 2) },
        { key: "gomerias", sweptAt: "2026-12-30", entries: each(town => (town === last ? 0 : 4)) },
      ],
      population: { units, cells },
      ...market,
      now: new Date("2026-12-30T12:00:00Z"),
    });
    expect(alone.spots).toEqual([]);
  });
});
