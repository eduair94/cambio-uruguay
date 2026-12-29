import { describe, expect, it } from "vitest";
import { DIRECTORIES_BY_KEY, DIRECTORY_KEYS, directoryOf, FILTER_MEANING, type DirectoryKey } from "../src/directories/registry";
import { directoryParams, directorySummaries, searchDirectory, SEARCHABLE_DIRECTORIES } from "../src/directories/search";
import { fakeSite } from "./fakeSite";

const moto = {
  key: "ml-MLU9",
  title: "Honda Wave 110",
  priceUsd: 1200,
  currency: "USD",
  year: 2020,
  km: 9000,
  department: "Canelones",
  permalink: "https://moto.mercadolibre.com.uy/MLU-9",
  picture: "https://http2.mlstatic.com/a.jpg",
  sourceName: "Mercado Libre",
};

describe("the registry", () => {
  it("names its sort, page and price filters consistently", () => {
    for (const key of DIRECTORY_KEYS) {
      const directory = directoryOf(key);
      expect(directory.page, key).toMatch(/^\/[a-z0-9-]+-uruguay|^\/[a-z0-9-]+$/);
      expect(directory.api, key).toMatch(/^\/api\//);
      if (directory.sort?.cheap) expect(directory.sort.values, key).toContain(directory.sort.cheap);
      for (const name of directory.local?.link ?? []) expect([...Object.keys(directory.filters), directory.text ?? "q", directory.department?.key], key).toContain(name);
    }
  });

  it("draws a row of every directory without a single field, instead of failing the search", () => {
    for (const key of DIRECTORY_KEYS) expect(() => directoryOf(key).row({}), key).not.toThrow();
  });

  it("never prints undefined, null or NaN from an incomplete advert", () => {
    for (const key of DIRECTORY_KEYS) {
      const row = directoryOf(key).row({ title: "Algo", name: "Algo", currency: null, price: null, department: null });
      expect(JSON.stringify(row), key).not.toMatch(/undefined|NaN|"null|null /);
    }
  });

  const facts = (key: DirectoryKey, raw: object) => directoryOf(key).row({ title: "x", name: "x", ...raw }).facts;

  it("says what a courier adds to its price per kilo, and nothing when it adds nothing", () => {
    expect(facts("couriers", { perKgUsd: 20, baseUsd: 10, rateIncludesSurcharge: true, extraFees: [{ label: "Despacho de aduana", usd: 75, when: "hasta 800" }, { label: "Envío al interior", usd: 7.5, kind: "optional", approximate: true }] })).toEqual([
      "más US$ 10,00 fijos por envío",
      "Despacho de aduana: US$ 75,00 (hasta 800)",
      "Envío al interior (opcional): ≈ US$ 7,50",
      "tarifa con todo incluido",
    ]);
    expect(facts("couriers", { perKgUsd: 17.5 })).toEqual(["más 10 % de tasa postal (TFSPU) sobre la tarifa y el cargo fijo"]);
    expect(facts("couriers", { baseUsd: 0, extraFees: null })).toEqual([]);
    // Its note names the same fee: said twice without a word, it was added twice.
    expect(facts("couriers", { baseUsd: 5, note: "manejo US$5" })![0]).toMatch(/una sola vez/);
  });

  it("tells a call where experience is a plus from one that does not say", () => {
    expect(facts("llamados", { experience: false })).toContain("la experiencia suma puntos, no es obligatoria");
    expect(facts("llamados", { experience: null })).toContain("el portal no dice si pide experiencia");
    expect(facts("llamados", { experience: true, licence: true, ageMin: 23, ageMax: null, quotas: ["afro"] })).toEqual(expect.arrayContaining(["pide experiencia", "pide libreta de conducir", "edad: desde 23", "cupos: afro"]));
  });

  it("does not pass one stage of a treatment for its whole price", () => {
    expect(facts("negocios", { prices: [{ service: "corona", amount: 385, currency: "USD", kind: "parte" }, { service: "limpieza", amount: 890, currency: "UYU", kind: "precio" }, { service: "consulta", amount: 0, currency: "UYU", kind: "precio" }] })).toEqual([
      "corona: por etapa o sesión, US$ 385",
      "limpieza: $ 890",
      "consulta: sin costo",
    ]);
  });

  it("summarises every directory for the tool description", () => {
    expect(directorySummaries().map((row) => row.key)).toEqual([...SEARCHABLE_DIRECTORIES]);
    expect(SEARCHABLE_DIRECTORIES).toContain("descuentos");
  });
});

describe("directoryParams", () => {
  const params = (key: DirectoryKey, input: object) => directoryParams(DIRECTORIES_BY_KEY[key], { directory: key, ...input });

  it("translates the shared arguments to the names of each directory", () => {
    expect(params("motos", { text: " honda  wave ", department: "canelones", maxPrice: 2000, sort: "cheapest", filters: ["tipo=scooter", "bajo=sí"] })).toEqual({
      q: "honda wave",
      departamento: "Canelones",
      precioMaxUsd: 2000,
      sort: "price_asc",
      tipo: "scooter",
      bajo: "1",
    });
    expect(params("ventas", { department: "Montevideo", minPrice: 100000 })).toEqual({ department: "Montevideo", minPrice: 100000 });
    expect(params("residenciales", { department: "Río Negro" })).toEqual({ departamento: "rio-negro" });
  });

  it("explains a filter, value, department or order that does not exist instead of dropping it", () => {
    expect(() => params("motos", { filters: ["cilindros=2"] })).toThrow(/no tiene el filtro "cilindros"\. Filtros: marca/);
    expect(() => params("motos", { filters: ["tipo=cuatriciclo"] })).toThrow(/no es un valor de "tipo"\. Valores: calle/);
    expect(() => params("motos", { filters: ["__proto__=1"] })).toThrow(/no tiene el filtro/);
    expect(() => params("motos", { filters: ["tipo="] })).toThrow(/le falta el valor/);
    expect(() => params("motos", { department: "Pocitos" })).toThrow(/no es un departamento/);
    expect(() => params("motos", { sort: "magia" })).toThrow(/Órdenes: recent/);
    expect(() => params("motos", { minPrice: 10, maxPrice: 5 })).toThrow(/mayor que/);
    expect(() => params("inmobiliarias", { maxPrice: 5 })).toThrow(/no filtra por precio/);
  });
});

describe("filters the site would drop in silence", () => {
  const params = (key: DirectoryKey, filters: string[], more = {}) => directoryParams(directoryOf(key), { directory: key, filters, ...more });

  it("reads a number as people write it and refuses what is not one", () => {
    expect(params("motos", ["kmMax=60.000 km", "anioDesde=2015"])).toEqual({ kmMax: 60000, anioDesde: 2015 });
    expect(params("ventas", ["minYield=4,5"])).toEqual({ minYield: 4.5 });
    expect(() => params("motos", ["kmMax=pocos"])).toThrow(/va un número entero entre 0 y 1\.000\.000/);
    expect(() => params("motos", ["anioDesde=15"])).toThrow(/va un número entero entre 1\.950/);
    expect(() => params("ventas", ["bedrooms=1,0"])).toThrow(/va un número entero/);
    expect(() => params("ventas", ["bedrooms=2", "bedrooms=0"])).toThrow(/un solo número por búsqueda/);
    expect(() => params("ventas", ["minYield=5", "minYield=7"])).toThrow(/un solo número por búsqueda/);
    expect(() => params("ventas", ["bedrooms=2,3"])).toThrow(/"2,3" no sirve para "bedrooms": va un número entero/);
  });

  it("refuses two options where the page reads one", () => {
    expect(() => params("motos", ["dias=1,7"])).toThrow(/una sola opción por búsqueda/);
    expect(params("motos", ["tipo=scooter,enduro"])).toEqual({ tipo: "scooter,enduro" });
    expect(params("depositos-alquiler", ["tipo=galpon,deposito"])).toEqual({ tipo: "galpon,deposito" });
  });

  it("reads a filter given twice as one with two options", () => {
    expect(params("depositos-alquiler", ["tipo=galpon", "tipo=deposito"])).toEqual({ tipo: "galpon,deposito" });
    expect(() => params("ventas", ["type=casa", "type=apartamento"])).toThrow(/una sola opción por búsqueda/);
    expect(params("ventas", ["type=casa", "type=casa"])).toEqual({ type: "casa" });
  });

  it("writes a brand as its key, and refuses one that leaves none", () => {
    expect(params("repuestos", ["marca=Mercedes Benz"])).toEqual({ marca: "mercedes-benz" });
    expect(params("motos", ["marca=Royal Enfield"])).toEqual({ marca: "royal-enfield" });
    expect(params("repuestos", ["marca=Citroën"])).toEqual({ marca: "citroen" });
    expect(() => params("repuestos", ["marca=???"])).toThrow(/no sirve para "marca"/);
  });

  it("looks up how a name is spelled before saying there is nothing", async () => {
    const calls: Array<Record<string, unknown>> = [];
    const facets = { neighborhoods: [{ value: "Cordón", count: 9 }, { value: "Atlántida Sur", count: 18 }] };
    const site = {
      get: async (_path: string, query: Record<string, unknown> = {}) => {
        calls.push(query);
        return query.neighborhood === undefined || query.neighborhood === "Cordón" ? { total: 9, items: [], facets } : { total: 0, items: [], facets: {} };
      },
    };
    const ask = (name: string) => searchDirectory(site as never, { directory: "ventas", filters: [`neighborhood=${name}`] });
    const out = await ask("cordon");
    expect(calls.at(-1)).toMatchObject({ neighborhood: "Cordón" });
    expect(out.data).toMatchObject({ total: 9 });
    expect(new URL(out.data.siteUrl as string).searchParams.get("neighborhood")).toBe("Cordón");
    // Nothing found keeps its link and says which names there are.
    for (const [name, names] of [["Atlántida", /Parecidos: Atlántida Sur \(18\)/], ["Narnia", /Opciones: Cordón \(9\)/]] as const) {
      const none = await ask(name);
      expect(none.text).toMatch(names);
      expect(new URL(none.data.siteUrl as string).searchParams.get("neighborhood")).toBe(name);
    }
  });

  it("tells which of several names found nothing", async () => {
    const found: Record<string, number> = { Aguada: 21, Cordón: 8, Lejana: 1 };
    const facets = { zona: [{ value: "Aguada", count: 21 }, { value: "Cordón", count: 8 }] };
    const site = {
      get: async (_path: string, { zona }: Record<string, unknown> = {}) => ({ total: zona === undefined ? 30 : String(zona).split(",").reduce((sum, name) => sum + (found[name] ?? 0), 0), items: [], facets }),
    };
    const ask = (zona: string) => searchDirectory(site as never, { directory: "depositos-alquiler", filters: [`zona=${zona}`] });
    const spelled = await ask("cordon,Aguada");
    expect(spelled.data).toMatchObject({ total: 29 });
    expect(new URL(spelled.data.siteUrl as string).searchParams.get("zona")).toBe("Cordón,Aguada");
    const partly = await ask("Narnia,Aguada");
    expect(partly.text).toMatch(/"Narnia" no tiene resultados en "zona"/);
    // Clients that hand the model only the data must say it too.
    expect(partly.data.notes).toContainEqual(expect.stringMatching(/"Narnia" no tiene resultados/));
    // One the site does not count among its commonest is not a wrong one.
    expect((await ask("Lejana,Aguada")).text).not.toMatch(/"Lejana"/);
  });

  it("writes a place the way the page reads it", async () => {
    expect(params("residenciales", ["lugar=Ciudad de la Costa"])).toEqual({ lugar: "ciudad-de-la-costa" });
    const answer = { entries: [{ name: "Ana", base: { barrio: "Punta Carretas" } }, { name: "Luis", base: { barrio: "Buceo" } }] };
    const ask = (barrio: string) => searchDirectory(fakeSite({ "/api/armadores": answer }).site, { directory: "armadores", filters: [`barrio=${barrio}`] });
    const out = await ask("punta-carretas");
    expect(out.data).toMatchObject({ total: 1, filtersInLink: true });
    expect(new URL(out.data.siteUrl as string).searchParams.get("barrio")).toBe("Punta Carretas");
    await expect(ask("Narnia")).rejects.toThrow(/no figura en "barrio". Opciones: Buceo, Punta Carretas/);
  });

  it("completes or refuses a filter the page only reads next to another", () => {
    expect(params("terrenos", ["zona=maldonado/la-barra"])).toEqual({ zona: "maldonado/la-barra", departamento: "Maldonado" });
    expect(() => params("terrenos", ["zona=la-barra"])).toThrow(/no sirve para "zona"/);
    expect(() => params("terrenos", ["zona=maldonado/la-barra"], { department: "Rocha" })).toThrow(/no coinciden/);
    expect(() => params("repuestos", ["modelo=volkswagen-gol"])).toThrow(/pide también "marca"/);
    expect(() => params("repuestos", ["tipo=vehiculos"], { maxPrice: 5000 })).toThrow(/no tiene precioMax/);
    expect(() => params("hogar-avisos", ["variante=frigobar"])).toThrow(/pide también "categoria"/);
  });

  it("refuses an option the site did not count, instead of answering with everything", async () => {
    const answer = { total: 45_544, items: [], facets: { pieces: [{ value: "paragolpes", count: 12 }, { value: "puerta", count: 9 }] } };
    const ask = (pieza: string) => searchDirectory(fakeSite({ "/api/repuestos": answer }).site, { directory: "repuestos", filters: [`pieza=${pieza}`] });
    await expect(ask("parachoques")).rejects.toThrow(/"parachoques" no es una opción de "pieza".*paragolpes \(12\), puerta \(9\)/);
    await expect(ask("paragolpes")).resolves.toMatchObject({ data: { total: 45_544 } });
  });
});

describe("searchDirectory", () => {
  it("returns rows, the total and the link that repeats the search", async () => {
    const { site, calls } = fakeSite({ "/api/motos": { total: 31, items: [moto], facets: { brands: [{ value: "honda", count: 20 }, { value: "yamaha", count: 11 }] } } });
    const out = await searchDirectory(site, { directory: "motos", text: "wave", maxPrice: 2000, sort: "cheapest" });
    expect(calls[0]!.query).toMatchObject({ q: "wave", precioMaxUsd: 2000, sort: "price_asc" });
    expect(out.data).toMatchObject({ directory: "motos", total: 31, filtersInLink: true });
    const url = new URL(out.data.siteUrl as string);
    expect(url.pathname).toBe("/motos-usadas-uruguay");
    expect(Object.fromEntries(url.searchParams)).toEqual({ q: "wave", precioMaxUsd: "2000", sort: "price_asc" });
    expect(out.text).toContain(`Ver esta búsqueda en el sitio: ${url.href}`);
    expect(out.text).toContain("Honda Wave 110 — US$ 1.200 — Canelones");
    expect(out.text).toContain("marca: honda (20), yamaha (11)");
  });

  it("orders branches by distance to a place, and keeps that place out of the link", async () => {
    const branch = (slug: string, lat: number) => ({ slug, casaName: "Gales", addressLabel: slug, deptLabel: "Montevideo", origin: "gales", lat, lng: -56.17 });
    const { site } = fakeSite({
      "/api/branches": { branches: [branch("lejos", -34.99), { ...branch("sin-punto", 0), lat: null }, branch("cerca", -34.895)] },
      "https://google-maps-proxy.checkleaked.cc/geocode": { results: [{ formatted_address: "Tres Cruces, Montevideo", geometry: { location: { lat: -34.894, lng: -56.166 } } }] },
    });
    const out = await searchDirectory(site, { directory: "sucursales-cambio", department: "Montevideo", filters: ["cerca=Tres Cruces"] });
    expect((out.data.items as Array<{ place: string }>).map(({ place }) => place)).toEqual(["cerca, Montevideo", "lejos, Montevideo"]);
    expect(out.text).toContain("a 0,4 km");
    expect(out.data.siteUrl).toBe("https://cambio-uruguay.com/sucursal");
    expect(out.data.filtersInLink).toBe(false);
  });

  it("takes a point as it comes, and refuses one that is not in Uruguay", async () => {
    const { site, calls } = fakeSite({ "/api/branches": { branches: [{ slug: "a", casaName: "Gales", addressLabel: "a", lat: -34.9, lng: -56.17 }] } });
    const near = (point: string) => searchDirectory(site, { directory: "sucursales-cambio", filters: [`cerca=${point}`] });
    expect((await near("-34.9,-56.16")).text).toContain("desde: -34.9,-56.16");
    await expect(near("-10,-20")).rejects.toThrow(/no cae en Uruguay/);
    await expect(near("-34.60,-58.38")).rejects.toThrow(/no cae en Uruguay/); // Buenos Aires
    expect(calls.every(({ path }) => path === "/api/branches")).toBe(true);
  });

  it.each([0, 2])("says that a department goes in its own field, with %i results", async (total) => {
    const { site } = fakeSite({ "/api/agencies": { items: total ? [{ agency: { name: "Montevideo Casas" } }] : [], total } });
    const ask = async (text: string, department?: string) => (await searchDirectory(site, { directory: "inmobiliarias", text, department })).text;
    expect(await ask("montevideo")).toContain('department="Montevideo"');
    expect(await ask("montevideo", "Montevideo")).not.toContain("si es el departamento");
    expect(await ask("casas")).not.toContain("si es el departamento");
  });

  it("says what the filters left out are for", async () => {
    const { site } = fakeSite({ "/api/property-sales": { total: 1, items: [], facets: {} } });
    expect((await searchDirectory(site, { directory: "ventas" })).text).toMatch(/Otros filtros: .*minYield \(renta bruta anual/);
  });

  it("puts the business type in the path", async () => {
    const { site, calls } = fakeSite({ "/api/negocios/dentistas": { matched: 1, items: [{ id: "a1", name: "Clínica", place: "Pocitos" }] } });
    const out = await searchDirectory(site, { directory: "negocios", filters: ["rubro=dentistas", "lugar=pocitos"] });
    expect(calls[0]!.query).toEqual({ lugar: "pocitos" });
    expect(out.data.siteUrl).toBe("https://cambio-uruguay.com/negocios-uruguay/dentistas?lugar=pocitos");
    expect(out.data.filtersInLink).toBe(true);
    await expect(searchDirectory(site, { directory: "negocios" })).rejects.toThrow(/Decí el rubro/);
  });

  it("filters a whole-list directory here and says when its link cannot carry the filters", async () => {
    const { site } = fakeSite({
      "/api/price-changes": {
        snapshot: {
          changes: [
            { title: "iPhone 13", vertical: "celulares", direction: "baja", from: 30000, to: 25000, currency: "UYU", at: "2026-12-20", url: "/celulares-uruguay/iphone-13" },
            { title: "Gol", vertical: "autos", direction: "suba", from: 9000, to: 9500, currency: "USD", at: "2026-12-20", url: "/autos-usados-uruguay/ml-1" },
          ],
        },
      },
    });
    const directory = directoryOf("cambios-de-precio");
    const { site: again } = fakeSite({ [directory.api]: await site.get("/api/price-changes") });
    const out = await searchDirectory(again, { directory: "cambios-de-precio", filters: ["rubro=celulares"] });
    expect(out.data).toMatchObject({ total: 1, filtersInLink: false });
    expect(out.text).toContain("sin estos filtros en el enlace");
  });

  it("says a directory is down instead of answering that there is nothing", async () => {
    const { site } = fakeSite({ "/api/motos": { unavailable: true, items: [] } });
    await expect(searchDirectory(site, { directory: "motos" })).rejects.toThrow(/no está disponible en este momento/);
  });

  it("says what a bare number of a filter measures, everywhere it names the filter", async () => {
    const { site } = fakeSite({ "/api/land": { total: 1, items: [{ title: "Lote" }], facets: { mar: [{ value: "frente", count: 1 }, { value: "200", count: 3 }] } } });
    await expect(searchDirectory(site, { directory: "terrenos", filters: ["mar=si"] })).rejects.toThrow(/Valores \(distancia al mar.*metros\): frente, 200/);
    expect((await searchDirectory(site, { directory: "terrenos" })).text).toMatch(/mar.{0,30}\(distancia al mar/);
    // A list of only numbers says nothing by itself: a new one needs its meaning.
    for (const key of DIRECTORY_KEYS)
      for (const [name, spec] of Object.entries(directoryOf(key).filters))
        if (Array.isArray(spec) && spec.length > 1 && spec.some((value) => /^\d+$/.test(value))) expect(Object.keys(FILTER_MEANING), `${key}.${name}`).toContain(name);
  });

  it("filters the public calls like the page: not required, or not said", async () => {
    const { site } = fakeSite({ "/api/llamados": { calls: [{ id: 1, title: "Con", experience: true }, { id: 2, title: "Sin", experience: false }, { id: 3, title: "Calla", experience: null }] } });
    const out = await searchDirectory(site, { directory: "llamados", filters: ["experiencia=no"] });
    expect((out.data.items as Array<{ title: string }>).map((row) => row.title)).toEqual(["Sin", "Calla"]);
  });

  it("answers the list, and says it is not sorted, when it cannot order by price", async () => {
    const { site } = fakeSite({ "/api/couriers": { couriers: [{ name: "Caro", perKgUsd: 20 }, { name: "Barato", perKgUsd: 15 }], items: [{ name: "Caro", perKgUsd: 20 }] } });
    const out = await searchDirectory(site, { directory: "couriers", sort: "cheapest" });
    expect(out.text.split("\n")[1]).toMatch(/no se ordena por precio/);
    expect(out.text).toMatch(/Caro/);
    expect(() => directoryParams(DIRECTORIES_BY_KEY.couriers, { directory: "couriers", sort: "magia" })).toThrow(/no filtra por orden/);
  });

  it("tells a business type nobody collected yet from one that failed to load", async () => {
    const down = { unavailable: true, items: [] };
    const hub = { rubros: [{ key: "dentistas", total: 1221 }, { key: "farmacias", total: 0 }], unavailable: false };
    const { site } = fakeSite({ "/api/negocios": hub, "/api/negocios/farmacias": down, "/api/negocios/dentistas": down });
    const ask = (type: string) => searchDirectory(site, { directory: "negocios", filters: [`rubro=${type}`] });
    await expect(ask("farmacias")).rejects.toThrow(/todavía no relevó farmacias.*Rubros con datos hoy: dentistas\./);
    await expect(ask("dentistas")).rejects.toThrow(/no está disponible en este momento/);
    const { site: noHub } = fakeSite({ "/api/negocios": { rubros: [], unavailable: true }, "/api/negocios/farmacias": down });
    await expect(searchDirectory(noHub, { directory: "negocios", filters: ["rubro=farmacias"] })).rejects.toThrow(/no está disponible en este momento/);
  });

  it("drops links and photos a client may not use", async () => {
    const { site } = fakeSite({ "/api/motos": { total: 1, items: [{ ...moto, title: "  Moto\n\nrara ", permalink: "javascript:alert(1)", picture: "http://x.test/a.jpg" }] } });
    const [item] = (await searchDirectory(site, { directory: "motos" })).data.items as Array<Record<string, unknown>>;
    expect(item).not.toHaveProperty("url");
    expect(item).not.toHaveProperty("image");
    expect(item!.title).toBe("Moto rara");
  });
});

describe("card discounts", () => {
  const offers = {
    issuers: [
      { bankId: "brou", bankName: "BROU", bankos: { credit: "10% con crédito BROU", debit: null, days: [3, 6] }, offers: [] },
      { bankId: "santander", bankName: "Santander", bankos: null, offers: [{ text: "15% de descuento", endsAt: "2027-01-31", conditions: ["Tope mensual $ 5.000"] }] },
    ],
  };

  it("answers which cards discount in a shop, with its days and conditions", async () => {
    const { site } = fakeSite({
      "/api/bankos/brand-search": { total: 1, hits: [{ brandId: "farmashop", name: "Farmashop", pageSlug: "farmashop", bankIds: ["brou", "santander"], locations: 105 }] },
      "/api/bankos/offers/farmashop": offers,
    });
    const out = await searchDirectory(site, { directory: "descuentos", text: "farmashop" });
    expect(out.text).toContain("BROU: crédito: 10% con crédito BROU (miércoles, sábado)");
    expect(out.text).toContain("Santander: 15% de descuento — Tope mensual $ 5.000 — hasta el 2027-01-31");
    expect(out.text).toContain("https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/marca/farmashop");
    expect(out.data.siteUrl).toBe("https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay?q=farmashop");
  });

  it("still names the cards when the detail of a shop does not load", async () => {
    const { site } = fakeSite({ "/api/bankos/brand-search": { total: 1, hits: [{ brandId: "x", name: "Equis", bankIds: ["brou"] }] } });
    expect((await searchDirectory(site, { directory: "descuentos", text: "equis" })).text).toContain("Con BROU");
  });

  it("lists an issuer's discounts of a category", async () => {
    const { site, calls } = fakeSite({
      "/api/bankos/brands": {
        tiers: [{ text: "20% los jueves" }],
        brands: [{ brandId: "a", name: "Farmacia A", categories: ["Farmacias"], locations: 3, offers: [{ bankId: "anda", credit: 0, debit: null, days: [4] }], pageSlug: null }],
      },
    });
    const out = await searchDirectory(site, { directory: "descuentos", filters: ["banco=ANDA", "rubro=farmacias"] });
    expect(calls[0]!.query).toEqual({ banco: "anda", rubro: "Farmacias" });
    expect(out.text).toContain("ANDA: crédito: 20% los jueves (jueves)");
    expect(out.data).toMatchObject({ siteUrl: "https://cambio-uruguay.com/descuentos-con-tarjeta-uruguay/anda", filtersInLink: false });
  });

  it("filters by day and keeps the ones that state none, without calling them a refusal", async () => {
    const offer = (days: number[] | null) => [{ bankId: "itau", credit: 0, debit: null, days }];
    const { site } = fakeSite({
      "/api/bankos/brands": { tiers: [{ text: "15%" }], brands: [{ brandId: "a", name: "Siempre", offers: offer(null) }, { brandId: "b", name: "Jueves", offers: offer([4]) }, { brandId: "c", name: "Finde", offers: offer([5, 6, 7]) }] },
    });
    const out = await searchDirectory(site, { directory: "descuentos", filters: ["banco=itau", "dia=Jueves"] });
    expect((out.data.items as Array<{ title: string }>).map((row) => row.title)).toEqual(["Siempre", "Jueves"]);
    expect(out.text).toMatch(/no nombra días.*sin restricción/);
    expect(out.data.filtersInLink).toBe(false);
    await expect(searchDirectory(site, { directory: "descuentos", filters: ["dia=hoy"] })).rejects.toThrow(/no es un día. Valores: lunes, .*miercoles/);
  });

  it("reads the days a discount only names in its text, card by card", async () => {
    const { site } = fakeSite({
      "/api/bankos/brands": {
        tiers: [{ text: "OCA los viernes" }, { text: "15% todos los días" }, { text: "de viernes a domingo 20%" }],
        brands: [
          { brandId: "a", name: "Viernes", offers: [{ bankId: "oca", credit: 0, debit: null, days: null }] },
          { brandId: "b", name: "Mixto", offers: [{ bankId: "oca", credit: 2, debit: 1, days: null }] },
        ],
      },
    });
    const out = await searchDirectory(site, { directory: "descuentos", filters: ["banco=oca", "dia=lunes"] });
    const items = out.data.items as Array<{ title: string; facts: string[] }>;
    expect(items.map((row) => row.title)).toEqual(["Mixto"]);
    expect(items[0]!.facts).toEqual(["OCA: débito: 15% todos los días"]);
  });

  it("names the days of each card in the offers of a shop, and says when they are not confirmed", async () => {
    const offers = [{ text: "25% en moda", cardLabel: "Visa Infinite", days: [2], daysConfirmed: true }, { text: "10% en todo", days: null, daysConfirmed: false }];
    const { site } = fakeSite({
      "/api/bankos/brand-search": { total: 1, hits: [{ brandId: "x", name: "Equis" }] },
      "/api/bankos/offers/x": { issuers: [{ bankId: "itau", bankos: null, offers }, { bankId: "brou", bankos: { credit: "15%", days: null }, offers: [offers[0], { text: "15%", days: null }] }] },
    });
    const { text } = await searchDirectory(site, { directory: "descuentos", text: "equis" });
    expect(text).toContain("Itaú: 25% en moda con Visa Infinite (martes); 10% en todo (día sin confirmar)");
    expect(text).toContain("BROU: crédito: 15%; 25% en moda con Visa Infinite (martes)");
  });

  it("refuses what it cannot filter by", async () => {
    const { site } = fakeSite({});
    await expect(searchDirectory(site, { directory: "descuentos" })).rejects.toThrow(/Decí el comercio/);
    await expect(searchDirectory(site, { directory: "descuentos", filters: ["banco=heritage"] })).rejects.toThrow(/no es un emisor/);
    await expect(searchDirectory(site, { directory: "descuentos", filters: ["banco=brou", "banco=itau"] })).rejects.toThrow(/una sola opción/);
    await expect(searchDirectory(site, { directory: "descuentos", text: "x", maxPrice: 3 })).rejects.toThrow(/no se filtran/);
  });
});
