import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { describe, expect, it, vi } from "vitest";
import reviewed from "../../classes/residenciales/reviewed.json";
import { askEach } from "../../classes/residenciales/askEach";
import type { Listed } from "../../classes/residenciales/merge";
import { findPlace, googleFacts, isSameHome, placesGateway, type PlacesGateway } from "../../classes/residenciales/places";
import { ownSite, publishEntries, refreshProfiles, republishEntries, type ProfileSources } from "../../classes/residenciales/profiles";
import type { GoogleFacts, ResidencialEntry, ResidencialProfile, SiteSurvey } from "../../classes/residenciales/types";
import { looksLikePhoto, readPage, servicesIn, siteFetch, socialProfile, surveySite, type SiteFetch } from "../../classes/residenciales/website";

const DAY = "2027-03-01";
const entry = (id: string, over: Partial<ResidencialEntry> = {}): ResidencialEntry => ({
  id, name: `Residencial ${id}`, status: "habilitado", department: "Montevideo", locality: "Montevideo", area: "Unión",
  address: "Asilo 3456", phones: ["24870000"], places: null, registeredIn: null, socialCertificate: false, lastLicensed: null, ...over,
});
const facts = (placeId: string, over: Partial<GoogleFacts> = {}): GoogleFacts => ({
  placeId, name: "Residencial", address: "Asilo 3456, Montevideo, Departamento de Montevideo, Uruguay", lat: -34.88, lng: -56.14,
  phone: null, website: null, rating: 4.5, count: 12, closed: false, ...over,
});
const profile = (homeId: string, over: Partial<ResidencialProfile> = {}): ResidencialProfile => ({
  homeId, google: null, googleDay: DAY, point: null, pointDay: DAY, site: null, siteDay: null, ...over,
});
const survey = (url: string, over: Partial<SiteSurvey> = {}): SiteSurvey => ({ url, readAt: DAY, photos: [], services: [], instagram: null, facebook: null, ...over });

describe("la ficha de Google es de este residencial", () => {
  const home: Listed = { name: "Dos Soles", department: "Montevideo", locality: "Montevideo", area: "Unión", address: "Asilo 3456", phones: ["24870000"] };
  const at = (name: string, address: string, phone: string | null = null) => isSameHome(home, { name, address, phone });

  it("por la misma puerta y el mismo nombre, aunque el nombre traiga publicidad", () => {
    expect(at("Residencial Dos Soles, habilitado por el MSP", "Asilo 3456, 11400 Montevideo, Departamento de Montevideo, Uruguay")).toBe(true);
  });
  it("no por el nombre solo: otro departamento u otra calle son otra casa", () => {
    expect(at("Residencial Dos Soles", "Asilo 3456, 90000 Canelones, Departamento de Canelones, Uruguay")).toBe(false);
    expect(at("Residencial Dos Soles", "Millán 4000, 11400 Montevideo, Departamento de Montevideo, Uruguay")).toBe(false);
  });
  it("una plazoleta con el mismo nombre no es un residencial", () => {
    expect(at("Plazoleta Dos Soles", "Asilo 3456, 11400 Montevideo, Departamento de Montevideo, Uruguay")).toBe(false);
  });

  it("busca, y sólo acepta la candidata que pasa el cruce con el teléfono del detalle", async () => {
    const right = facts("bien", { name: "Residencial Dos Soles" });
    const wrong = facts("mal", { name: "Farmacia Unión" });
    const gateway: PlacesGateway = { search: async () => [wrong, right], details: async id => (id === "bien" ? right : wrong) };
    expect((await findPlace(home, gateway))?.placeId).toBe("bien");
    expect(await findPlace(home, { ...gateway, search: async () => [wrong] })).toBeNull();
  });

  it("no toma una calle por un negocio ni un puntaje sin opiniones", () => {
    const raw = { place_id: "x", name: "Asilo", formatted_address: "Asilo", geometry: { location: { lat: -34, lng: -56 } }, rating: 0, user_ratings_total: 0 };
    expect(googleFacts({ ...raw, types: ["route"] })).toBeNull();
    expect(googleFacts(raw)).toMatchObject({ rating: null, count: 0, closed: false });
    expect(googleFacts({ ...raw, business_status: "CLOSED_PERMANENTLY" })?.closed).toBe(true);
  });

  it("sin cuota no es «no está»: falla", async () => {
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ status: "OVER_QUERY_LIMIT" })));
    await expect(placesGateway("http://x").details("1")).rejects.toThrow("OVER_QUERY_LIMIT");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ status: "OK" })));
    await expect(placesGateway("http://x").details("1")).rejects.toThrow("OK sin la ficha");
    vi.stubGlobal("fetch", async () => new Response(JSON.stringify({ status: "NOT_FOUND" })));
    expect(await placesGateway("http://x").details("1")).toBeNull();
    vi.unstubAllGlobals();
  });
});

describe("lo que dice el sitio web", () => {
  const keys = (...blocks: string[]) => servicesIn(blocks).map(service => service.key);

  it("publica un servicio con la frase que lo nombra", () => {
    expect(servicesIn(["Somos una casa familiar. Contamos con enfermería y médico geriatra."])).toEqual([
      { key: "medico", quote: "Contamos con enfermería y médico geriatra." },
      { key: "enfermeria", quote: "Contamos con enfermería y médico geriatra." },
    ]);
  });
  it("no publica lo que niega, lo que exige la ley, una opinión ni un dato de contacto", () => {
    expect(keys("No contamos con médico en la casa.")).toEqual([]);
    expect(keys("El decreto exige un médico de referencia.")).toEqual([]);
    expect(keys("Gracias a los enfermeros por cuidar a mi madre.")).toEqual([]);
    expect(keys("Enfermería: llamar al 099 123 456")).toEqual([]);
  });
  // Todas salen de sitios reales leídos el 26/12/2026.
  it("no toma por oferta una pregunta, una necesidad ni otra cosa con la misma palabra", () => {
    expect(keys("¿Aceptan personas con Alzheimer o demencia?")).toEqual([]);
    expect(keys("Buscamos prevenir el deterioro cognitivo de los adultos mayores.")).toEqual([]);
    expect(keys("Las personas de la tercera edad requieren una constante atención médica.")).toEqual([]);
    expect(keys("Servicio de limpieza las 24hrs", "Guardia de seguridad las 24 hrs", "Lavandería 24hrs")).toEqual([]);
    expect(keys("A unos pasos del Jardín Botánico.")).toEqual([]);
    expect(keys("Ante un problema de salud llamamos a la emergencia móvil del residente.")).toEqual([]);
    expect(keys("Estancias por rehabilitación o convalecencia.")).toEqual([]);
  });
  it("no cita el nombre de una persona ni lo que dijo un familiar", () => {
    expect(keys("15:00h Fisioterapia con Claudia Correa")).toEqual([]);
    expect(keys("Comidas de nuestra cocinera Antonela, con supervisión de la nutricionista.")).toEqual([]);
    expect(keys("“Todo impecable, bellísimos jardines.”")).toEqual([]);
    expect(keys("Habitaciones individuales con Baño privado")).toEqual(["habitacion-individual", "bano-privado"]);
  });
  it("separa dos textos que la página pega", () => {
    expect(servicesIn(["Menú de nutricionistas especializadosLavandería y Wi-Fi"])).toEqual([{ key: "nutricion", quote: "Menú de nutricionistas especializados" }]);
  });
  it("recorta una frase larga alrededor de la palabra", () => {
    const [found] = servicesIn([`${"Una casa con historia ".repeat(20)}y fisioterapia semanal ${"para cada residente ".repeat(20)}`]);
    expect(found.quote).toContain("fisioterapia");
    expect(found.quote.length).toBeLessThanOrEqual(186);
  });

  it("separa los ítems de una lista y descarta logos, íconos y bancos de imágenes", () => {
    const page = readPage(
      `<header><img src="/marca.jpg"></header><ul><li>Médico</li><li>Jardín</li></ul>
       <img src="/fotos/patio.jpg"><img src="/logo.png"><img src="/shutterstock_12.jpg"><img data-src="fachada.webp" src="data:image/gif;base64,x">
       <a href="/servicios#uno">s</a><a href="https://otro.uy/servicios">o</a><a href="https://www.instagram.com/dossoles/?hl=es">ig</a>
       <a href="https://facebook.com/uno">a</a><a href="https://facebook.com/dos">b</a>`,
      "https://dossoles.uy/"
    );
    expect(page.blocks).toEqual(["Médico", "Jardín"]);
    expect(page.photos).toEqual(["https://dossoles.uy/fotos/patio.jpg", "https://dossoles.uy/fachada.webp"]);
    expect(page.links).toEqual(["https://dossoles.uy/servicios"]);
    expect(page).toMatchObject({ instagram: "https://www.instagram.com/dossoles", facebook: null });
  });
  it("reconoce un perfil y no un botón de compartir", () => {
    expect(socialProfile("facebook", "https://www.facebook.com/sharer/sharer.php?u=x")).toBeNull();
    expect(socialProfile("facebook", "https://m.facebook.com/HogarX/")).toBe("https://www.facebook.com/HogarX");
  });

  /** Un JPEG de mentira: la cabecera con las medidas y relleno. */
  const jpeg = (width: number, height: number, fill = 1): Buffer => {
    const head = Buffer.from([0xff, 0xd8, 0xff, 0xc0, 0, 17, 8, height >> 8, height & 255, width >> 8, width & 255, 3, 1, 0x22, 0, 2, 0x11, 1, 3, 0x11, 1]);
    return Buffer.concat([head, Buffer.alloc(20_000, fill)]);
  };
  it("una foto tiene tamaño y proporción de foto", () => {
    expect(looksLikePhoto(jpeg(1200, 800))).toBe(true);
    expect(looksLikePhoto(jpeg(1600, 300))).toBe(false);
    expect(looksLikePhoto(jpeg(200, 200))).toBe(false);
  });

  const site = (over: Partial<Record<string, { status?: number; body: string; finalUrl?: string }>>): SiteFetch => ({
    page: async url => (over[url] ? { status: 200, finalUrl: url, ...over[url]! } : { status: 404, body: "", finalUrl: url }),
    image: async url => (/igual/.test(url) ? jpeg(1200, 800) : jpeg(1200, 800, 7)),
  });
  it("lee la portada y las páginas útiles, y no repite una foto", async () => {
    const read = await surveySite("https://dossoles.uy/", DAY, site({
      "https://dossoles.uy/": { body: '<div><p>Recreación.</p><img src="/igual-1.jpg"><a href="/servicios">s</a></div>' },
      "https://dossoles.uy/servicios": { body: '<div><p>Médico.</p><img src="/igual-2.jpg"><img src="/otra.jpg"></div>' },
    }), 0);
    expect(read?.photos).toEqual(["https://dossoles.uy/igual-1.jpg", "https://dossoles.uy/otra.jpg"]);
    expect(read?.services.map(service => service.key)).toEqual(["medico", "recreacion"]);
  });
  it("de una red o una mutualista no saca servicios: hablan de todas sus casas", async () => {
    const url = `https://${reviewed.notTheirs[0]}/`;
    const body = '<div><p>Médico.</p><a href="https://facebook.com/mutualista">f</a></div>';
    expect(await surveySite(url, DAY, site({ [url]: { body } }), 0)).toMatchObject({ services: [], facebook: null });
  });
  it("una página o una foto que no contesta deja la lectura a medias; un 404, no", async () => {
    const home = { "https://dossoles.uy/": { body: '<div><p>Médico.</p><img src="/patio.jpg"><a href="/servicios">s</a></div>' } };
    expect((await surveySite("https://dossoles.uy/", DAY, site(home), 0))?.partial).toBeUndefined();
    for (const status of [403, 503]) {
      expect((await surveySite("https://dossoles.uy/", DAY, site({ ...home, "https://dossoles.uy/servicios": { status, body: "" } }), 0))?.partial).toBe(true);
    }
    const noPhotos: SiteFetch = { ...site(home), image: async () => { throw new Error("sin respuesta"); } };
    expect(await surveySite("https://dossoles.uy/", DAY, noPhotos, 0)).toMatchObject({ partial: true, photos: [], services: [{ key: "medico" }] });
  });
  it("null si no se puede leer, si robots.txt no deja o si el dominio hoy es de otro", async () => {
    const home = { body: "<div>hola</div>" };
    expect(await surveySite("https://dossoles.uy/", DAY, site({}), 0)).toBeNull();
    expect(await surveySite("https://dossoles.uy/", DAY, site({ "https://dossoles.uy/": home, "https://dossoles.uy/robots.txt": { body: "User-agent: *\nDisallow: /" } }), 0)).toBeNull();
    expect(await surveySite("https://dossoles.uy/", DAY, site({ "https://dossoles.uy/": { ...home, finalUrl: "https://casino.example/" } }), 0)).toBeNull();
  });

  it("una guía o una red social no es el sitio propio", () => {
    expect(ownSite("https://www.instagram.com/dossoles")).toBeNull();
    expect(ownSite("https://www.1122.com.uy/x")).toBeNull();
    expect(ownSite("https://dossoles.uy/?utm_source=google&id=2")).toBe("https://dossoles.uy/?id=2");
  });
});

describe("poner al día", () => {
  const run = (entries: ResidencialEntry[], stored: ResidencialProfile[], over: Partial<ProfileSources> = {}, google = 100) => {
    const saved: ResidencialProfile[] = [];
    const sources = {
      google: { search: vi.fn(async () => []), details: vi.fn(async (id: string) => facts(id)) },
      locate: vi.fn(async () => null), survey: vi.fn(async () => null), save: async (one: ResidencialProfile) => void saved.push(one), ...over,
    };
    return refreshProfiles(entries, stored, DAY, sources, { google, sitesUntil: Date.now() + 5_000 }).then(result => ({ ...result, sources, saved }));
  };

  it("relee la ficha de Google vencida y no la de ayer", async () => {
    const { sources, saved } = await run([entry("a"), entry("b")], [
      profile("a", { google: facts("ga"), googleDay: "2027-01-01" }), profile("b", { google: facts("gb"), googleDay: "2027-02-28" }),
    ]);
    expect(sources.google.details).toHaveBeenCalledTimes(1);
    expect(saved).toEqual([expect.objectContaining({ homeId: "a", googleDay: DAY })]);
  });

  it("no vuelve a preguntar por una ficha revisada que Google da a otro", async () => {
    const [id] = Object.entries(reviewed.places).find(([, place]) => place === false)!;
    const { sources } = await run([entry(id)], []);
    expect(sources.google.search).not.toHaveBeenCalled();
    expect(sources.google.details).not.toHaveBeenCalled();
  });

  it("con Google caído deja de insistir y conserva lo que había", async () => {
    const homes = Array.from({ length: 40 }, (_, index) => entry(`h${index}`));
    const stored = homes.map(home => profile(home.id, { google: facts(home.id), googleDay: "2027-01-01" }));
    const details = vi.fn(async () => { throw new Error("sin cuota"); });
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { profiles, saved, done, down } = await run(homes, stored, { google: { search: vi.fn(), details } });
    vi.restoreAllMocks();
    expect(details.mock.calls.length).toBeLessThan(15);
    expect(done.google).toBe(0);
    expect(down).toEqual(["Google Maps"]);
    expect(saved).toEqual([]);
    expect(profiles.get("h0")?.google?.placeId).toBe("h0");
  });

  it("ubica la dirección sólo de quien no está en Google", async () => {
    const locate = vi.fn(async () => ({ lat: -34.9, lng: -56.2 }));
    const { profiles } = await run([entry("a"), entry("b"), entry("c", { address: null })], [profile("a", { google: facts("ga"), pointDay: null }), profile("b", { pointDay: null }), profile("c", { pointDay: null })], { locate });
    expect(locate).toHaveBeenCalledTimes(1);
    expect(profiles.get("b")?.point).toEqual({ lat: -34.9, lng: -56.2 });
  });
  it("un punto fuera del departamento es otra calle con el mismo nombre", async () => {
    const { profiles } = await run([entry("a", { department: "Canelones", address: "Canelones 2324" })], [], { locate: async () => ({ lat: -34.9068, lng: -56.1643 }) });
    expect(profiles.get("a")).toMatchObject({ point: null, pointDay: DAY });
  });

  it("lee una vez el sitio que comparten dos casas, y una lectura fallida no borra la anterior", async () => {
    const web = "https://cadena.uy/";
    const with_ = (id: string, site: SiteSurvey | null) => profile(id, { google: facts(`g${id}`, { website: web }), site, siteDay: "2027-01-01" });
    const good = vi.fn(async (url: string) => survey(url));
    expect((await run([entry("a"), entry("b")], [with_("a", null), with_("b", null)], { survey: good })).profiles.get("b")?.site?.url).toBe(web);
    expect(good).toHaveBeenCalledTimes(1);

    const { profiles } = await run([entry("a")], [with_("a", survey(web, { readAt: "2027-01-01" }))], { survey: async () => { throw new Error("caído"); } });
    expect(profiles.get("a")).toMatchObject({ site: { readAt: "2027-01-01" }, siteDay: DAY });
  });

  const sixty = Array.from({ length: 60 }, (_, index) => index);
  const down = async (): Promise<null> => { throw new Error("caído"); };
  it("con el servicio caído no anota nada y deja de preguntar", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const ask = vi.fn(down);
    const done = vi.fn();
    expect(await askEach(sixty, ask, done)).toBe(false);
    expect(ask.mock.calls.length).toBeLessThan(20);
    expect(await askEach([1, 2], ask, done)).toBe(false);
    expect(done).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
  it("sesenta direcciones que no existen se anotan todas: no se vuelve a preguntar cada semana", async () => {
    const noted: number[] = [];
    expect(await askEach(sixty, async () => null, item => void noted.push(item))).toBe(true);
    expect(noted.sort((a, b) => a - b)).toEqual(sixty);
  });
  it("un pedido que falla entre otros buenos queda sin anotar, y sólo ése", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const noted: number[] = [];
    expect(await askEach([1, 2, 3], async item => (item === 2 ? down() : null), item => void noted.push(item))).toBe(true);
    expect(noted.sort()).toEqual([1, 3]);
    vi.restoreAllMocks();
  });

  it("Google caído se avisa aunque hubiera una sola ficha por preguntar", async () => {
    vi.spyOn(console, "warn").mockImplementation(() => {});
    const { down: silent } = await run([entry("a")], [], { google: { search: down as never, details: down as never } });
    vi.restoreAllMocks();
    expect(silent).toEqual(["Google Maps"]);
  });

  it("una foto cortada a mitad de la descarga no es «no hay foto»; una que no está, sí", async () => {
    const server = createServer((request, response) => {
      if (request.url === "/cortada.jpg") return void (response.writeHead(200, { "content-length": "9999" }), response.write("x"), setTimeout(() => response.destroy(), 20));
      response.writeHead(404).end();
    });
    await new Promise<void>(resolve => server.listen(0, "127.0.0.1", resolve));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    await expect(siteFetch.image(`${base}/cortada.jpg`)).rejects.toThrow();
    expect(await siteFetch.image(`${base}/no-esta.jpg`)).toBeNull();
    server.close();
  });
  it("el mismo sitio con https o sin www conserva lo leído", async () => {
    const before = survey("http://www.dossoles.uy/", { readAt: "2027-01-01", instagram: "https://www.instagram.com/dossoles" });
    const stored = profile("a", { google: facts("g", { website: "https://dossoles.uy/" }), site: before, siteDay: "2027-02-28" });
    expect((await run([entry("a")], [stored])).profiles.get("a")?.site).toEqual({ ...before, url: "https://dossoles.uy/" });
    // Y una página en mantenimiento no borra la red social que era lo único que decía.
    expect((await run([entry("a")], [stored], { survey: async url => survey(url) })).profiles.get("a")?.site?.instagram).toBe(before.instagram);
  });

  it.each([
    ["a medias", { photos: [], partial: true }, "2027-01-20", "2027-01-20"],
    ["vacía", {}, "2027-01-20", "2027-01-20"],
    ["vacía, y la buena tiene más de 120 días", {}, "2026-10-01", DAY],
    ["a medias que dice más que la que había", { photos: ["https://x.uy/1.jpg", "https://x.uy/2.jpg"], partial: true }, "2027-01-20", DAY],
    ["completa y con algo", { photos: ["https://x.uy/1.jpg"] }, "2027-01-20", DAY],
  ])("una lectura del sitio %s: queda la que corresponde", async (_, over, goodDay, kept) => {
    const web = "https://dossoles.uy/";
    const before = survey(web, { readAt: goodDay, services: [{ key: "medico", quote: "Médico." }] });
    const { profiles } = await run([entry("a")], [profile("a", { google: facts("g", { website: web }), site: before, siteDay: "2027-01-20" })], { survey: async () => survey(web, over) });
    expect(profiles.get("a")?.site?.readAt).toBe(kept);
  });
});

describe("lo que se publica", () => {
  const publish = (entries: ResidencialEntry[], profiles: ResidencialProfile[] = [], published: Array<{ id: string; slug?: string }> = []) =>
    publishEntries(entries, new Map(profiles.map(one => [one.homeId, one])), published);

  it("cada casa tiene su dirección, legible y única", () => {
    const same = { name: "Dos Soles" };
    expect(publish([entry("aaaaaaaa", same), entry("bbbbbbbb", { ...same, address: "Joanicó 12" }), entry("cccccccc", { ...same, address: null })]).map(one => one.slug)).toEqual([
      "dos-soles-union", "dos-soles-union-joanico-12", "dos-soles-union-cccccc",
    ]);
  });
  it("una dirección ya dada no cambia ni se le da a otra", () => {
    const out = publish([entry("nueva", { name: "Dos Soles" }), entry("vieja", { name: "Otro nombre" })], [], [{ id: "vieja", slug: "dos-soles-union" }]);
    expect(out.map(one => one.slug)).toEqual(["dos-soles-union-asilo-3456", "dos-soles-union"]);
  });
  it("una ficha de Google es de una sola casa", () => {
    const out = publish([entry("a"), entry("b")], [profile("a", { google: facts("g") }), profile("b", { google: facts("g") })]);
    expect(out.map(one => one.google?.placeId ?? null)).toEqual(["g", null]);
  });
  it("sin la ficha de Google, tampoco lleva su sitio", () => {
    const shared = facts("g", { website: "https://dossoles.uy/" });
    expect(publish([entry("a"), entry("b")], [profile("a", { google: shared }), profile("b", { google: shared })]).map(one => one.website)).toEqual(["https://dossoles.uy/", null]);
  });
  it("la dirección de una casa que ya no está no se le da a otra", () => {
    expect(publish([entry("nueva", { name: "Dos Soles" })], [], [{ id: "vieja", slug: "dos-soles-union" }])[0].slug).toBe("dos-soles-union-asilo-3456");
    expect(republishEntries([entry("nueva", { name: "Dos Soles" })], [], [{ id: "vieja", slug: "dos-soles-union" }])[0].slug).toBe("dos-soles-union-asilo-3456");
  });
  it("de las fotos del sitio salen sólo las revisadas", () => {
    const good = reviewed.photos[3];
    const web = "https://dossoles.uy/";
    const [one] = publish([entry("a")], [profile("a", { google: facts("g", { website: web }), site: survey(web, { photos: ["https://dossoles.uy/cumple.jpg", good], services: [{ key: "medico", quote: "Médico." }] }) })]);
    expect(one).toMatchObject({ photos: [good], services: ["medico"], website: web, lat: -34.88 });
  });
  it("si no se pueden leer los perfiles queda lo publicado, con lo que hoy dicen las listas", () => {
    const before = publish([entry("a")], [profile("a", { google: facts("g") })]);
    const [a, b] = republishEntries([entry("a", { status: "registro" }), entry("b")], before);
    expect(a).toMatchObject({ slug: before[0].slug, status: "registro", google: { placeId: "g" }, lat: -34.88 });
    expect(b).toMatchObject({ google: null, photos: [] });
  });
  it("sin nada averiguado, la ficha sale igual", () => {
    expect(publish([entry("a")])[0]).toMatchObject({ google: null, lat: null, website: null, photos: [], services: [] });
  });
});

it("lo revisado a mano está bien formado", () => {
  expect(new Set(reviewed.photos).size).toBe(reviewed.photos.length);
  expect(reviewed.photos.every(photo => photo.startsWith("https://"))).toBe(true);
  const places = Object.values(reviewed.places).filter(Boolean);
  expect(new Set(places).size).toBe(places.length);
});
