import { describe, expect, it, vi } from "vitest";
import { buildSnapshot, entryOf, PUBLISH_DAYS } from "../../classes/negocios/build";
import { departmentAt } from "../../classes/negocios/geo";
import { hoursOf, placeFacts, placeName, slugFor } from "../../classes/negocios/place";
import { acceptReading, readingHash } from "../../classes/negocios/reading";
import { RUBROS, rubroOf } from "../../classes/negocios/rubros";
import { refreshed, runNegocios, type RunOptions } from "../../classes/negocios/run";
import { ownWebsite, pageText, readSite, siteKey } from "../../classes/negocios/site";
import { memoryStore } from "../../classes/negocios/store";
import { newSweep, rootCells, runSweep, splitCell, touchesUruguay, type AskNearby } from "../../classes/negocios/sweep";
import type { BusinessPlace, SiteReading } from "../../classes/negocios/types";

const DAY = "2026-12-27";
const DENTISTAS = rubroOf("dentistas")!;
const noWait = async (): Promise<void> => undefined;

const raw = (id: string, over: Record<string, unknown> = {}) => ({
  place_id: id, name: `Clínica Dental ${id}`, business_status: "OPERATIONAL", rating: 4.5, user_ratings_total: 12, vicinity: "Avenida Brasil 2500, Montevideo",
  geometry: { location: { lat: -34.91, lng: -56.15 } }, plus_code: { compound_code: "3RQ2+22 Montevideo, Departamento de Montevideo, Uruguay" }, ...over,
});
const facts = (over: Record<string, unknown> = {}, rubro = DENTISTAS) => placeFacts(raw("a", over), rubro, () => "Pocitos", DAY);

describe("una ficha de Google", () => {
  it("toma departamento, localidad, barrio y calle de donde Google los escribe", () => {
    expect(facts()).toMatchObject({ department: "Montevideo", locality: "Montevideo", barrio: "Pocitos", address: "Avenida Brasil 2500", rating: 4.5, reviews: 12, status: "abierto" });
    expect(facts({ plus_code: { compound_code: "HH77+GF Juan L. Lacaze, Colonia Department, Uruguay" }, vicinity: "Juan L. Lacaze" })).toMatchObject({ department: "Colonia", locality: "Juan L. Lacaze", barrio: null, address: null });
  });
  it.each([
    ["Entre Ríos nombra a Uruguay y no es Uruguay", { plus_code: { compound_code: "GQ8J+22 Concepción del Uruguay, Entre Ríos, Argentina" } }],
    ["la vereda brasileña de Rivera, sin código ni teléfono uruguayo", { plus_code: undefined, geometry: { location: { lat: -30.897, lng: -55.54 } } }],
    ["un nombre que no es un nombre", { name: "." }],
    ["una peluquería archivada como dentista", { name: "Beauty Point" }],
    ["un laboratorio", { name: "Laboratorio Dental Jaca" }],
  ])("deja afuera %s", (_, over) => expect(facts(over)).toBeNull());
  it("no confunde un consultorio con lo que dice su eslogan, y acepta una ficha sin código lejos de la frontera", () => {
    expect(facts({ name: "Clínica Odontología Cavalleri - Dental, Health & Beauty" })).not.toBeNull();
    expect(facts({ plus_code: undefined, vicinity: "FPG5+Q4H, Eudoro Melo, Canelones", geometry: { location: { lat: -34.52, lng: -56.28 } } })).toMatchObject({ department: "Canelones", locality: "Canelones" });
  });
  it("en un rubro que se busca por palabra, el nombre tiene que decirlo", () => {
    expect(facts({ name: "Estación Ancap" }, rubroOf("gomerias")!)).toBeNull();
    expect(facts({ name: "Gomería El Rápido 24 hs" }, rubroOf("gomerias")!)).not.toBeNull();
  });
  it("sin opiniones no hay calificación", () => expect(facts({ user_ratings_total: 0, rating: 0 })).toMatchObject({ rating: null, reviews: 0 }));
  it("corta el nombre lleno de palabras y no repite una dirección", () => {
    expect(placeName("🦷 Clínica Sol | Implantes, ortodoncia, blanqueamiento, carillas y prótesis en Pocitos")).toBe("Clínica Sol");
    const place = { name: "Farmacia Central", barrio: null, locality: "Salto", department: "Salto" };
    expect(slugFor(place, new Set())).toBe("farmacia-central");
    expect(slugFor(place, new Set(["farmacia-central"]))).toBe("farmacia-central-salto");
    expect(slugFor(place, new Set(["farmacia-central", "farmacia-central-salto"]))).toBe("farmacia-central-salto-2");
  });
  it("resume el horario", () => {
    const period = (day: number, open: string, close: string, closeDay = day) => ({ open: { day, time: open }, close: { day: closeDay, time: close } });
    expect(hoursOf({ periods: [{ open: { day: 0, time: "0000" } }] }, DAY)).toMatchObject({ open24: true, saturday: true, sunday: true, late: true });
    expect(hoursOf({ periods: [period(1, "0900", "1900"), period(6, "0900", "1300")] }, DAY)).toMatchObject({ open24: false, saturday: true, sunday: false, late: false });
    expect(hoursOf({ periods: [period(5, "1800", "0100", 6)] }, DAY)).toMatchObject({ late: true, saturday: false });
    expect(hoursOf({ weekday_text: [] }, DAY)).toBeNull();
  });
});

describe("el sitio propio", () => {
  it("una red, una guía o un perfil no son su sitio", () => {
    for (const url of ["https://www.instagram.com/clinica", "https://linktr.ee/x", "https://wa.me/598", "ftp://x.uy", "roto", null]) expect(ownWebsite(url)).toBeNull();
    expect(ownWebsite("https://clinica.uy/?utm_source=google&p=2#a")).toBe("https://clinica.uy/?p=2");
    expect(siteKey("http://www.Clinica.uy/")).toBe(siteKey("https://clinica.uy"));
  });
  it("de una página larga guarda el comienzo y lo que rodea a los precios", () => {
    const text = pageText(["Clínica Sol", ...Array.from({ length: 400 }, (_, i) => `Un párrafo de relleno número ${i}`), "Limpieza", "$ 1.700"]);
    expect(text.length).toBeLessThanOrEqual(6_000);
    expect(text).toMatch(/^Clínica Sol[\s\S]*Limpieza\n\$ 1\.700$/);
  });
  it("lee primero las páginas de precios, también si terminan en .html, y conserva los renglones repetidos", async () => {
    const pages: Record<string, string> = {
      "https://sol.uy/": `<html><body><p>Clínica Sol</p><a href="/servicios">a</a><a href="/precios.html">b</a></body></html>`,
      "https://sol.uy/precios.html": "<html><body><table><tr><td>Limpieza</td><td>$ 1.500</td></tr><tr><td>Consulta</td><td>$ 1.500</td></tr></table></body></html>",
      "https://sol.uy/servicios": "<html><body><p>Implantes</p></body></html>",
    };
    const asked: string[] = [];
    const fetchPage = async (url: string) => {
      asked.push(url);
      return { status: pages[url] ? 200 : 404, body: pages[url] ?? "", finalUrl: url };
    };
    const site = await readSite("https://sol.uy/", DAY, fetchPage, 0);
    expect(asked).toEqual(["https://sol.uy/robots.txt", "https://sol.uy/", "https://sol.uy/precios.html", "https://sol.uy/servicios"]);
    expect(site!.pages[1]).toEqual({ url: "https://sol.uy/precios.html", text: "Limpieza\n$ 1.500\nConsulta\n$ 1.500" });
  });
});

const TEXT = [
  "Limpieza dental $ 1.700", "Blanqueamiento U$S 150 por sesión", "Implantes desde $48.000", "Limpieza (por maxilar): $U 1.500 en efectivo; $U 1.650 con tarjeta",
  "Brackets metálicos Consultar", "Extracción $ 2.500 Corona $ 15.000", "Primera consulta sin costo", "Con tu cobertura, consultas sin cargo", "Promo blanqueamiento $ 4.400 hasta diciembre 2024",
  "Plan Black Hasta 50% menos en implantes y ortodoncia. $ 4.900 por mes", "No realizamos ortodoncia", "¿Hacen endodoncia?", "Carillas $ 1", "Trabajamos con prótesis", "Conducto\n$ 6.600",
].join("\n");
const PAGES = [{ url: "https://sol.uy/", text: TEXT }];
const price = (service: string, amount: number, quote: string, over = {}) => ({ service, label: "x", amount, currency: "UYU", kind: "precio", quote, ...over });
const reading = (raw: unknown): SiteReading => ({ hash: readingHash("dentistas", PAGES), readAt: DAY, model: "m", raw });
const prices = (...items: unknown[]) => acceptReading(reading({ services: [], prices: items }), DENTISTAS, PAGES).prices;

describe("lo que se le cree a la lectura", () => {
  it("acepta el precio escrito al lado de su servicio, con su moneda y su clase", () => {
    expect(prices(price("limpieza", 1700, "Limpieza dental $ 1.700", { label: "Limpieza dental" }))).toMatchObject([{ amount: 1700, currency: "UYU", kind: "precio", label: "Limpieza dental", url: "https://sol.uy/" }]);
    expect(prices(price("blanqueamiento", 150, "Blanqueamiento U$S 150 por sesión", { currency: "USD" }))).toMatchObject([{ currency: "USD", kind: "parte", label: "Blanqueamiento" }]);
    expect(prices(price("implante", 48000, "Implantes desde $48.000"))).toMatchObject([{ kind: "desde" }]);
    expect(prices(price("limpieza", 1500, "Limpieza (por maxilar): $U 1.500 en efectivo; $U 1.650 con tarjeta"))).toMatchObject([{ kind: "parte", currency: "UYU" }]);
    expect(prices(price("plan", 4900, "Plan Black Hasta 50% menos en implantes y ortodoncia. $ 4.900 por mes"))).toMatchObject([{ kind: "mensual" }]);
    expect(prices(price("conducto", 6600, "Conducto $ 6.600"))).toHaveLength(1);
  });
  it.each([
    ["una frase que la página no tiene", price("limpieza", 1700, "Limpieza $ 1.700")],
    ["otro monto", price("limpieza", 1600, "Limpieza dental $ 1.700")],
    ["pesos dichos como dólares", price("limpieza", 1700, "Limpieza dental $ 1.700", { currency: "USD" })],
    ["dólares dichos como pesos", price("blanqueamiento", 150, "Blanqueamiento U$S 150 por sesión")],
    ["el precio del servicio de al lado", price("extraccion", 15000, "Extracción $ 2.500 Corona $ 15.000")],
    ["un monto imposible para ese servicio", price("carillas", 1, "Carillas $ 1")],
    ["un servicio que no admite precio o no existe", price("sauna", 1700, "Limpieza dental $ 1.700")],
    ["una promoción de otro año", price("blanqueamiento", 4400, "Promo blanqueamiento $ 4.400 hasta diciembre 2024")],
    ["un cero inventado", price("brackets", 0, "Brackets metálicos Consultar")],
    ["la consulta gratis de los afiliados", price("consulta", 0, "Con tu cobertura, consultas sin cargo")],
    ["basura", null],
  ])("rechaza %s", (_, item) => expect(prices(item)).toEqual([]));
  it("una consulta gratis dicha así vale cero", () => expect(prices(price("consulta", 0, "Primera consulta sin costo"))).toMatchObject([{ amount: 0 }]));
  it("un servicio exige su frase: ni negado, ni en una pregunta, ni con otra palabra", () => {
    const services = [["protesis", "Trabajamos con prótesis"], ["brackets", "No realizamos ortodoncia"], ["conducto", "¿Hacen endodoncia?"], ["ninos", "Trabajamos con prótesis"]].map(([service, quote]) => ({ service, quote }));
    expect(acceptReading(reading({ services, prices: [] }), DENTISTAS, PAGES).services).toEqual([{ key: "protesis", from: "sitio", quote: "Trabajamos con prótesis" }]);
  });
  it("una respuesta rota no rompe la publicación", () => {
    for (const broken of [null, "x", { services: 3, prices: [1] }]) expect(acceptReading(reading(broken), DENTISTAS, PAGES)).toEqual({ services: [], prices: [] });
  });
});

const place = (over: Partial<BusinessPlace> = {}): BusinessPlace => ({ ...refreshed(undefined, facts()!, new Set()), ...over });
describe("la ficha publicada", () => {
  const details = { readAt: DAY, website: "https://sol.uy/", hours: null };
  const site = { readAt: DAY, pages: PAGES, instagram: "https://www.instagram.com/sol", facebook: null };
  it("junta lo que dice el nombre con lo que dice el sitio, y rotula cada cosa", () => {
    const entry = entryOf(place({ name: "Sol Ortodoncia", details, site, reading: reading({ services: [{ service: "protesis", quote: "Trabajamos con prótesis" }], prices: [] }) }), DENTISTAS);
    expect(entry.services).toEqual([{ key: "brackets", from: "nombre", quote: null }, { key: "protesis", from: "sitio", quote: "Trabajamos con prótesis" }]);
    expect(entry).toMatchObject({ website: "https://sol.uy/", instagram: "https://www.instagram.com/sol", siteReadAt: DAY });
  });
  it("una lectura de otro texto o un sitio que ya no es suyo no publican nada", () => {
    const old = { ...reading({ services: [{ service: "protesis", quote: "Trabajamos con prótesis" }], prices: [] }), hash: "otro" };
    expect(entryOf(place({ details, site, reading: old }), DENTISTAS)).toMatchObject({ services: [], siteReadAt: null });
    expect(entryOf(place({ details: { ...details, website: "https://www.facebook.com/clinicasol" }, site, reading: reading({}) }), DENTISTAS)).toMatchObject({ website: null, instagram: null, facebook: "https://www.facebook.com/clinicasol" });
  });
  it("no publica lo cerrado ni lo que Google dejó de mostrar", () => {
    const old = new Date(Date.parse(DAY) - (PUBLISH_DAYS + 1) * 86_400_000).toISOString().slice(0, 10);
    const all = [place(), place({ placeId: "b", slug: "b", status: "cerrado" }), place({ placeId: "c", slug: "c", seenAt: old }), place({ placeId: "d", slug: "d", status: "cerrado-por-ahora" })];
    expect(buildSnapshot(all, DENTISTAS, DAY, new Date(), DAY).entries.map(({ placeId, closedForNow }) => [placeId, closedForNow])).toEqual([["a", false], ["d", true]]);
  });
});

describe("el barrido", () => {
  it("cubre los 19 departamentos y no busca en Buenos Aires", () => {
    const cells = rootCells();
    expect(cells.length).toBeLessThan(80);
    expect(touchesUruguay({ lat: -34.6, lng: -58.4, half: 5 })).toBe(false);
    expect(departmentAt(-34.9, -56.16)).toBe("Montevideo");
    expect(splitCell({ lat: -33, lng: -56, half: 35 })).toHaveLength(4);
  });
  /** Un país donde cada negocio está en un punto: contesta 20 por página, 60 como mucho. */
  const world = (points: { id: string; lat: number; lng: number }[]) => {
    let calls = 0;
    const queries = new Map<string, unknown[]>();
    const ask: AskNearby = async search => {
      calls++;
      const key = "token" in search ? search.token : `${calls}:0`;
      if (!("token" in search)) {
        const inside = points.filter(p => Math.hypot((p.lat - search.lat) * 111_000, (p.lng - search.lng) * 92_000) <= search.radiusM).slice(0, 60);
        queries.set(String(calls), inside.map(p => raw(p.id, { geometry: { location: { lat: p.lat, lng: p.lng } } })));
      }
      const [query, from] = key.split(":");
      const list = queries.get(query)!;
      const next = Number(from) + 20;
      return { results: list.slice(Number(from), next), next: next < list.length ? `${query}:${next}` : null };
    };
    return { ask, calls: () => calls };
  };
  const POINTS = Array.from({ length: 300 }, (_, i) => ({ id: `p${i}`, lat: -34.9 + (i % 20) * 0.004, lng: -56.2 + Math.floor(i / 20) * 0.006 }));

  it("encuentra a todos partiendo sólo donde hay más de sesenta, y el plan ahorra pedidos la vez siguiente", async () => {
    const found = new Set<string>();
    const first = world(POINTS);
    const onCell = async (places: unknown[]) => places.forEach(p => found.add((p as { place_id: string }).place_id));
    const end = await runSweep(newSweep(), { ask: first.ask, mayAsk: () => true, onCell, wait: noWait });
    expect(found.size).toBe(300);
    expect(end).toMatchObject({ pending: [], failed: 0 });
    const second = world(POINTS);
    found.clear();
    await runSweep(newSweep(end.leaves), { ask: second.ask, mayAsk: () => true, onCell, wait: noWait });
    expect(found.size).toBe(300);
    expect(second.calls()).toBeLessThan(first.calls());
  });
  it("cortado por el cupo, sigue donde quedó sin perder ni repetir cuadrados", async () => {
    const whole = world(POINTS);
    const count = await runSweep(newSweep(), { ask: whole.ask, mayAsk: () => true, onCell: async () => undefined, wait: noWait }).then(() => whole.calls());
    const { ask, calls } = world(POINTS);
    const found = new Set<string>();
    let state = newSweep();
    let runs = 0;
    while (state.pending.length && runs++ < 40) {
      let left = 25;
      let spent = false;
      state = await runSweep(state, {
        ask: async search => (left-- > 0 ? ask(search) : ((spent = true), null)),
        mayAsk: () => !spent,
        onCell: async (places, now) => {
          state = structuredClone(now);
          places.forEach(p => found.add((p as { place_id: string }).place_id));
        },
        wait: noWait,
      });
    }
    expect(found.size).toBe(300);
    expect(state.failed).toBe(0);
    // Lo único que se repite son las páginas de los cuadrados que el corte dejó a medias.
    expect(calls()).toBeLessThan(count + runs * 12);
  });

  describe("la corrida entera", () => {
    const options = (store: ReturnType<typeof memoryStore>, over: Partial<RunOptions> = {}): RunOptions => ({
      store, googleBase: "", locate: () => "Pocitos", now: new Date(`${DAY}T12:00:00Z`), day: DAY, until: Date.now() + 60_000, only: "dentistas",
      ask: () => ({ ask: world(POINTS).ask, spent: () => false }),
      details: async id => ({ website: id === "p1" || id === "p2" ? "https://sol.uy/" : null, hours: undefined, status: "OPERATIONAL" }),
      survey: async () => ({ readAt: DAY, pages: PAGES, instagram: null, facebook: null }),
      read: async () => reading({ services: [], prices: [price("limpieza", 1700, "Limpieza dental $ 1.700")] }),
      wait: noWait, log: () => undefined, ...over,
    });
    it("barre, mira fichas, lee una vez el sitio de una cadena y publica", async () => {
      const store = memoryStore();
      const survey = vi.fn(options(store).survey!);
      const read = vi.fn(options(store).read!);
      expect(await runNegocios(options(store, { survey, read }))).toBe(true);
      const { entries } = store.published.get("dentistas")!;
      expect(entries).toHaveLength(300);
      expect(new Set(entries.map(entry => entry.slug)).size).toBe(300);
      expect(entries.filter(entry => entry.prices.length).map(entry => entry.placeId).sort()).toEqual(["p1", "p2"]);
      expect([survey.mock.calls.length, read.mock.calls.length]).toEqual([1, 1]);
      // La corrida siguiente no vuelve a pagar nada de lo leído.
      await runNegocios(options(store, { survey, read, only: undefined, ask: () => { throw new Error("no le toca"); }, noGoogle: true }));
      expect([survey.mock.calls.length, read.mock.calls.length]).toEqual([1, 1]);
    });
    it("sin Claude el directorio sale igual y el sitio queda pendiente", async () => {
      const store = memoryStore();
      expect(await runNegocios(options(store, { read: async () => null }))).toBe(true);
      expect(store.published.get("dentistas")!.entries).toHaveLength(300);
      const read = vi.fn(async () => reading({ services: [], prices: [] }));
      await runNegocios(options(store, { read, noGoogle: true }));
      expect(read).toHaveBeenCalledTimes(1);
    });
    it("un barrido flaco no reemplaza al anterior y avisa", async () => {
      const store = memoryStore();
      await runNegocios(options(store));
      const later = { day: "2027-01-25", now: new Date("2027-01-25T12:00:00Z") };
      expect(await runNegocios(options(store, { ...later, ask: () => ({ ask: world(POINTS.slice(0, 50)).ask, spent: () => false }) }))).toBe(false);
      expect((await store.state("dentistas")).sweptAt).toBe(DAY);
      expect(store.published.get("dentistas")!.entries).toHaveLength(300);
    });
    it("al que faltó en un barrido completo se lo busca por su id, y sólo sale si Google lo da por cerrado", async () => {
      const store = memoryStore();
      await runNegocios(options(store));
      const later = { day: "2027-01-25", now: new Date("2027-01-25T12:00:00Z") };
      const asked: string[] = [];
      await runNegocios(options(store, {
        ...later, ask: () => ({ ask: world(POINTS.slice(2)).ask, spent: () => false }),
        details: async id => { asked.push(id); return id === "p0" ? "gone" : { website: null, hours: undefined, status: "OPERATIONAL" }; },
      }));
      expect(asked.sort()).toEqual(["p0", "p1"]);
      const ids = store.published.get("dentistas")!.entries.map(entry => entry.placeId);
      expect(ids).toHaveLength(299);
      expect(ids).not.toContain("p0");
    });
    it("respeta el tope del mes: corta el barrido y lo sigue otro día sin publicar a medias", async () => {
      const store = memoryStore();
      const { ask } = world(POINTS);
      const capped = (max: number) => {
        let spent = false;
        let left = max;
        return () => ({ ask: (async search => (left-- > 0 ? ask(search) : ((spent = true), null))) as AskNearby, spent: () => spent });
      };
      expect(await runNegocios(options(store, { ask: capped(30) }))).toBe(true);
      expect(store.published.size).toBe(0);
      await runNegocios(options(store, { ask: capped(10_000), only: undefined }));
      expect(store.published.get("dentistas")!.entries).toHaveLength(300);
    });
  });
});

it("los rubros están bien formados", () => {
  expect(new Set(RUBROS.map(rubro => rubro.key)).size).toBe(RUBROS.length);
  for (const rubro of RUBROS) {
    expect(!!rubro.type !== !!rubro.keyword, rubro.key).toBe(true);
    expect(new Set(rubro.services.map(service => service.key)).size, rubro.key).toBe(rubro.services.length);
    for (const { proof, name } of rubro.services) for (const pattern of [proof, name]) expect(pattern?.source ?? "").not.toMatch(/[áéíóúñA-Z]/);
  }
});
