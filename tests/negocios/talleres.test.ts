import { describe, expect, it } from "vitest";
import { checkOfficialServices, namesAddress, parseOfficialSources, type OfficialSources } from "../../classes/negocios/officialCheck";
import { belongsTo } from "../../classes/negocios/place";
import { rubroOf } from "../../classes/negocios/rubros";
import { runNegocios, type RunOptions } from "../../classes/negocios/run";
import { memoryStore } from "../../classes/negocios/store";
import { fold } from "../../classes/residenciales/text";

const TALLERES = rubroOf("talleres-mecanicos")!;
const DAY = "2027-01-02";

describe("qué es un taller", () => {
  // Nombres de Google Maps leídos el 31/12/2026 en doce zonas.
  it.each([
    ["Taller Mecánico KAIZEN - Autorizado por AYAX S.A.", ["car_repair"], true],
    ["Zunino", ["car_repair"], true],
    ["El Tano 2 Chapa y Pintura", ["car_repair"], true],
    ["EL CARISMA Taller de Chapa, Pintura y Lavadero", ["car_repair"], true],
    ["MOVILCAR PAYSANDÚ auxilio mecanico 24hs. GOMERIA NO ES UN SERVICIO DE 24HS", ["car_repair"], true],
    ["Service Oficial Citroën", [], true],
    ["Desirello Electricidad De Autos", ["electrician"], true],
    ["Mecánica de Motos y Automotriz X", ["car_repair"], true],
    ["EG electricidad", ["electrician"], false],
    ["RUBEN MARTINEZ - INGENIERO MECANICO", [], false],
    ["TALLER DE LOS SANTOS CERRAJERÍA Y LLAVES CODIFICADAS", ["store"], false],
    ["Taller de costura Ana", [], false],
    ["Hyundai Fidocar", ["car_dealer", "store"], false],
    ["H y G Neumaticos", ["car_repair", "store"], false],
    ["3GNeumaticos", ["car_repair"], false],
    ["Gomería y Vulcanizadora Rubens. Taller de reparación de neumáticos", ["car_repair"], false],
    ["Gomeria Móvil MKL Montevideo Auxilio Traslados", ["car_repair"], false],
    ["Gomería y Taller La Amistad", ["car_repair"], true],
    ["Gomería lubricentro y mecánica el tano Dogliotti", ["car_repair"], true],
    ["Gomeria y auxilio mecánico 24 horas", ["car_repair"], true],
    ["Casa Vila Repuestos", ["car_repair"], false],
    ["Hangar Estética Automotriz", ["car_repair"], false],
    ["LavaJato", ["car_repair", "car_wash"], false],
    ["Instituto de chapa y pintura Provita", ["car_repair"], false],
  ])("«%s» %j entra: %s", (name, types, enters) => expect(belongsTo(TALLERES, name, types)).toBe(enters));
  it.each([
    ["Electromecánica Trust", ["mecanica", "electricidad"]],
    ["Mecánica y electricidad de autos", ["mecanica", "electricidad"]],
    ["Taller de Chapa, Pintura y Sacabollos por compañías de seguros", ["chapa", "seguros"]],
    ["SS Lubricentro", ["service"]],
    ["Moreira Service", []],
    ["Camionetas del Sur", []],
  ])("de «%s» se sabe %j", (name, keys) =>
    expect(TALLERES.services.filter(service => service.name?.test(fold(name))).map(service => service.key)).toEqual(keys)
  );
});

const raw = (id: string, name: string, types: string[] = ["car_repair"]) => ({
  place_id: id,
  name,
  types,
  business_status: "OPERATIONAL",
  rating: 4.5,
  user_ratings_total: 12,
  vicinity: "Florida 1234, Montevideo",
  geometry: { location: { lat: -34.9, lng: -56.19 } },
  plus_code: { compound_code: "3RQ2+22 Montevideo, Departamento de Montevideo, Uruguay" },
});

describe("un service oficial entra aunque su nombre no diga que es un taller", () => {
  const options = (store: ReturnType<typeof memoryStore>, over: Partial<RunOptions> = {}): RunOptions => ({
    store,
    googleBase: "",
    locate: () => null,
    now: new Date(`${DAY}T12:00:00Z`),
    day: DAY,
    until: Date.now() + 60_000,
    only: "talleres-mecanicos",
    official: ["fidocar"],
    ask: () => async () => ({ results: [raw("t1", "Taller Uno"), raw("fidocar", "Hyundai Fidocar", ["car_dealer"]), raw("dealer", "Car Plus Automóviles", ["car_dealer"])], next: null }),
    place: async id => raw(id, "Hyundai Fidocar", ["car_dealer"]),
    details: async id => ({ placeId: id, name: id === "t1" ? "Taller Uno" : "Hyundai Fidocar", types: [id === "t1" ? "car_repair" : "car_dealer"], website: null, hours: undefined, status: "OPERATIONAL", phone: null, photo: null }),
    survey: async () => null,
    read: async () => null,
    wait: () => new Promise(resolve => setImmediate(resolve)),
    log: () => undefined,
    ...over,
  });
  const published = (store: ReturnType<typeof memoryStore>) => store.published.get("talleres-mecanicos")!.entries.map(entry => entry.placeId).sort();

  it("lo trae el barrido, y la ficha no lo saca por el nombre", async () => {
    const store = memoryStore();
    await runNegocios(options(store));
    expect(published(store)).toEqual(["fidocar", "t1"]);
  });
  it("si ninguna búsqueda lo muestra se pide por su ficha, una sola vez", async () => {
    const store = memoryStore();
    const asked: string[] = [];
    const over: Partial<RunOptions> = {
      ask: () => async () => ({ results: [raw("t1", "Taller Uno")], next: null }),
      place: async id => (asked.push(id), raw(id, "Hyundai Fidocar", ["car_dealer"])),
    };
    await runNegocios(options(store, over));
    await runNegocios(options(store, { ...over, day: "2027-01-03" }));
    expect(published(store)).toEqual(["fidocar", "t1"]);
    expect(asked).toEqual(["fidocar"]);
  });
  it("vuelve si había salido por el nombre, y sin la lista sale", async () => {
    const store = memoryStore();
    await runNegocios(options(store, { official: undefined }));
    expect(published(store)).toEqual(["t1"]);
    await runNegocios(options(store, { noGoogle: false, day: "2027-01-03" }));
    expect(published(store)).toEqual(["fidocar", "t1"]);
  });
  it("una ficha que no contesta, o que Google juntó con otra, no se guarda", async () => {
    for (const place of [async () => null, async () => raw("otro-id", "Hyundai Fidocar")]) {
      const store = memoryStore();
      await runNegocios(options(store, { place, ask: () => async () => ({ results: [raw("t1", "Taller Uno")], next: null }) }));
      expect(published(store)).toEqual(["t1"]);
    }
  });
  it("si Google no contesta, o se acabó el tiempo, no pregunta por todos", async () => {
    const official = Array.from({ length: 40 }, (_, index) => `oficial-${index}`);
    for (const [until, most] of [
      [Date.now() + 60_000, 6],
      [0, 0],
    ]) {
      let asked = 0;
      await runNegocios(options(memoryStore(), { official, until, place: async () => (asked++, null) }));
      expect(asked).toBe(most);
    }
  });
  it("el que ya estaba y la regla de hoy no toma sale en la próxima corrida, salvo que sea oficial", async () => {
    const store = memoryStore();
    await runNegocios(options(store));
    const saved = await store.places("talleres-mecanicos");
    await store.savePlaces(saved.map(place => ({ ...place, name: "Gomería Rubens" })));
    await runNegocios(options(store, { day: "2027-01-03", noGoogle: true }));
    expect(published(store)).toEqual(["fidocar"]);
  });
  it("no toca los otros rubros", async () => {
    const store = memoryStore();
    await runNegocios(options(store, { only: "gomerias", ask: () => async () => ({ results: [raw("g1", "Gomería Uno")], next: null }) }));
    expect(store.published.get("gomerias")!.entries).toHaveLength(1);
    expect(await store.places("talleres-mecanicos")).toEqual([]);
  });
});

describe("la revisión semanal de los services oficiales", () => {
  const URL_A = "https://marca.uy/talleres";
  const SOURCES: OfficialSources = {
    byHandAt: "2026-12-31",
    places: ["a", "b"],
    points: [
      { id: "marca:a", brand: "marca", url: URL_A, written: "Bvar. Artigas 4596" },
      { id: "marca:b", brand: "marca", url: URL_A, written: "José E. Rodó 1420" },
    ],
  };
  const setup = () => {
    const site: Record<string, string | undefined> = {};
    const store = memoryStore();
    const run = async (day: string, sources = SOURCES, until?: number) => {
      const fetchPage = async (url: string) => (site[url] === undefined ? null : { status: 200, body: site[url]!, finalUrl: url });
      await checkOfficialServices({ store, sources, day, now: new Date(`${day}T12:00:00Z`), fetchPage, wait: 0, until });
      return Object.fromEntries((await store.officialCheck())!.points.map(({ id, ...rest }) => [id, rest]));
    };
    return { site, store, run };
  };

  it("reconoce la dirección en el HTML, en un JSON o con los acentos escapados", () => {
    for (const body of [
      "<li><b>Bvar.</b> Artigas&nbsp;4596</li>",
      '{"dir":"Bvar. Artigas 4596, Montevideo"}',
      "BVAR. ARTIGAS 4596",
    ])
      expect(namesAddress(body, "Bvar. Artigas 4596"), body).toBe(true);
    expect(namesAddress('{"dir":"Jos\\u00e9 E. Rod\\u00f3 1420"}', "José E. Rodó 1420")).toBe(true);
    expect(namesAddress("Jos&eacute; E. Rod&#243; 1420", "José E. Rodó 1420")).toBe(true);
    expect(namesAddress("Bvar. Artigas 45961", "Bvar. Artigas 4596")).toBe(false);
  });
  it("cuenta al que la marca sacó, y vuelve a cero cuando vuelve", async () => {
    const { site, run } = setup();
    site[URL_A] = "Bvar. Artigas 4596 · José E. Rodó 1420";
    expect(await run("2027-01-01")).toEqual({ "marca:a": { askedAt: "2027-01-01", okAt: "2027-01-01", misses: 0 }, "marca:b": { askedAt: "2027-01-01", okAt: "2027-01-01", misses: 0 } });
    site[URL_A] = "Bvar. Artigas 4596";
    expect((await run("2027-01-05"))["marca:b"].misses).toBe(0); // todavía no toca
    expect((await run("2027-01-08"))["marca:b"]).toEqual({ askedAt: "2027-01-08", okAt: "2027-01-01", misses: 1 });
    expect((await run("2027-01-15"))["marca:b"].misses).toBe(2);
    site[URL_A] = "Bvar. Artigas 4596 · José E. Rodó 1420";
    expect((await run("2027-01-22"))["marca:b"]).toEqual({ askedAt: "2027-01-22", okAt: "2027-01-22", misses: 0 });
  });
  it("una página caída, o que cambió entera, no prueba que los hayan sacado a todos", async () => {
    const { site, run } = setup();
    site[URL_A] = "Bvar. Artigas 4596 · José E. Rodó 1420";
    await run("2027-01-01");
    site[URL_A] = undefined;
    expect((await run("2027-01-08"))["marca:a"].misses).toBe(0);
    site[URL_A] = "<div id=root></div>";
    expect((await run("2027-01-15"))["marca:a"]).toEqual({ askedAt: "2027-01-15", okAt: "2027-01-01", misses: 0 });
  });
  it("en una lista de varias páginas, el que cambió de página sigue, y sin una de ellas no se sabe", async () => {
    const { site, run } = setup();
    const second = `${URL_A}?page=2`;
    const sources = { ...SOURCES, points: [SOURCES.points[0], { ...SOURCES.points[1], url: second }] };
    Object.assign(site, { [URL_A]: "Bvar. Artigas 4596", [second]: "José E. Rodó 1420" });
    await run("2027-01-01", sources);
    Object.assign(site, { [URL_A]: "José E. Rodó 1420 · Bvar. Artigas 4596", [second]: "Otro 123" });
    expect((await run("2027-01-08", sources))["marca:b"]).toMatchObject({ okAt: "2027-01-08", misses: 0 });
    Object.assign(site, { [URL_A]: "Bvar. Artigas 4596", [second]: undefined });
    expect((await run("2027-01-15", sources))["marca:b"]).toMatchObject({ okAt: "2027-01-08", misses: 0 });
  });
  it("una marca que no se alcanzó a leer sigue pendiente, y se lee al otro día", async () => {
    const { site, run, store } = setup();
    site[URL_A] = "Bvar. Artigas 4596 · José E. Rodó 1420";
    expect(await run("2027-01-01", SOURCES, 0)).toEqual({});
    expect((await run("2027-01-02"))["marca:a"]).toEqual({ askedAt: "2027-01-02", okAt: "2027-01-02", misses: 0 });
    expect((await run("2027-01-09", SOURCES, 0))["marca:a"].askedAt).toBe("2027-01-02");
    expect((await store.officialCheck())!.byHandAt).toBe("2026-12-31");
  });
  it("el que se sacó del registro no queda en la revisión, y una respuesta rota no es un registro vacío", async () => {
    const { site, run } = setup();
    site[URL_A] = "Bvar. Artigas 4596 · José E. Rodó 1420";
    await run("2027-01-01");
    expect(Object.keys(await run("2027-01-02", { ...SOURCES, points: [SOURCES.points[0]] }))).toEqual(["marca:a"]);
    expect(parseOfficialSources(SOURCES)).toEqual(SOURCES);
    for (const broken of [null, "<html>", {}, { places: [], points: SOURCES.points }, { places: ["a"] }]) expect(() => parseOfficialSources(broken)).toThrow();
    expect(() => parseOfficialSources({ places: ["a"], points: [{ id: "x", brand: "x", url: "http://127.0.0.1/", written: "x" }] })).toThrow();
  });
});
