import { describe, expect, it } from "vitest";
import { harvestNewCarWebs, type KnownCar } from "../../classes/autos/newWeb";
import { readNewCarSite, readNewCarSites, type PageReader } from "../../classes/autos/newWeb/harvest";
import { NEW_CAR_HOSTS } from "../../classes/autos/newWeb/hosts";
import { identifyNewCar, identifySite, modelFuels, notTheListPrice, type NewCarContext } from "../../classes/autos/newWeb/identify";
import { dollarsOf, pattern, rowsOf, strip } from "../../classes/autos/newWeb/pattern";
import { readAutostore, readHyundaiModel, readShoppingDeAutos, readWooProducts } from "../../classes/autos/newWeb/readers";
import { NEW_CAR_SITES, type NewCarSite } from "../../classes/autos/newWeb/sites";
import type { NewCarOffer } from "../../classes/autos/newWeb/types";
import { buildCarDictionary } from "../../classes/autos/catalog/dictionary";
import { carKeyFor, safeSourcePermalink, safeSourcePicture } from "../../classes/autos/sources/registry";

const NOW = new Date("2026-12-24T12:00:00.000Z");
const known = (brandId: string, brand: string, modelId: string, model: string, fuel: KnownCar["fuel"] = "nafta", times = 3): KnownCar[] =>
  Array.from({ length: times }, () => ({ source: "mercadolibre", brandId, brand, modelId, model, fuel }));
const KNOWN: KnownCar[] = [
  ...known("vw", "Volkswagen", "polo", "Polo"), ...known("vw", "Volkswagen", "t-cross", "T-Cross"),
  ...known("ni", "Nissan", "frontier", "Frontier", "diesel"), ...known("ni", "Nissan", "x-trail", "X-Trail"),
  ...known("gwm", "GWM", "haval-jolion", "Haval Jolion"), ...known("gwm", "GWM", "haval-h6", "Haval H6"),
  ...known("jmc", "JMC", "jmev-3", "Jmev 3", "electrico"), ...known("ge", "Geely", "ex5", "EX5", "electrico"),
  ...known("le", "Leapmotor", "c10", "C10", "electrico", 5), ...known("le", "Leapmotor", "c-10", "C-10", "electrico"),
  ...known("hy", "Hyundai", "kona", "Kona"), ...known("hy", "Hyundai", "h1", "H1", "diesel"), ...known("bm", "BMW", "x1", "X1"),
];
const context: NewCarContext = { observedAt: NOW.toISOString(), now: NOW, dictionary: buildCarDictionary(KNOWN, []), fuels: modelFuels(KNOWN) };
const dealer: NewCarSite = { id: "concesionaria-x", kind: "concesionaria", name: "Concesionaria X", origin: "https://autostore.com.uy", department: "Colonia" };
const offer = (overrides: Partial<NewCarOffer>): NewCarOffer => ({
  brand: null, name: "Polo", version: null, year: null, priceUsd: 19_990, from: false, url: "https://autostore.com.uy/auto", picture: null, info: null, ...overrides,
});
const read = (overrides: Partial<NewCarOffer>, site: NewCarSite = dealer) => identifyNewCar(site, offer(overrides), context);

describe("la tira de textos", () => {
  it("deja enlaces y fotos en su lugar y saltea lo que no se ve", () => {
    expect(strip('<a class="c" href="/modelos/polo"><img data-src="/polo.webp" src="data:x"><h3>Polo &amp; m&aacute;s</h3><script>var a="USD 1"</script></a><a href="tel:1">USD 18.990</a>'))
      .toBe("|→/modelos/polo|▣/polo.webp|Polo & más|USD 18.990|");
  });
  it("de las fotos que ofrece la página toma la del tamaño de una tarjeta", () => {
    const srcset = "https://a.com/p?x=1,2 320w,https://a.com/p?x=3 680w, https://a.com/p?x=4 1600w";
    expect(strip(`<img src="https://a.com/p?wid=NaN" srcset="${srcset}">`)).toBe("|▣https://a.com/p?x=3|");
    // La variante perezosa de la misma foto: la lista viaja en data-srcset.
    expect(strip(`<img src="data:image/gif;base64,R0" data-src="https://a.com/p?wid=NaN" data-srcset="${srcset}">`)).toBe("|▣https://a.com/p?x=3|");
    expect(strip('<img src="/a.jpg" srcset="/a-300.jpg 300w"><img src="/b.jpg" srcset="/b@2x.jpg 2x">')).toBe("|▣/a-300.jpg|▣/b.jpg|");
  });
  it("lee dólares y nunca pesos", () => {
    expect([dollarsOf("USD 29.990"), dollarsOf("U$S 18,500"), dollarsOf("Desde US$ 21990 imp. inc."), dollarsOf("$ 990.000"), dollarsOf("USD 990")])
      .toEqual([29_990, 18_500, 21_990, null, null]);
  });
  it("un patrón no junta el nombre de un auto con el precio del siguiente", () => {
    const text = "|→/a|Sin precio|→/b|▣/b.jpg|Polo|Desde|USD 18.990|→/c|T-Cross|USD 25.990|";
    expect(rowsOf(text, pattern("{url}|{pic}|{name}|{from}{price}")).map(row => [row.name, row.url, row.price, row.from]))
      .toEqual([["Polo", "/b", 18_990, true]]);
    expect(rowsOf(text, pattern("{url:/c}|{2}{name}|{price}"))).toMatchObject([{ name: "T-Cross", price: 25_990, from: false }]);
  });
  it("descarta el precio de leasing, sin IVA o para empresas", () => {
    const price = pattern("{name}|{price}");
    expect(rowsOf("|RD6|USD 24.500|*Precio leasing|KQ51|USD 18.000 + IVA|Polo|USD 18.990|Conocé más|", price).map(row => row.price)).toEqual([18_990]);
    expect(() => pattern("{precio}")).toThrow("patrón desconocido");
  });
});

const CARDS = `<div><a href="/modelos/polo"><img src="/polo.webp"><h3>Polo</h3><p>Desde USD 18.990</p></a></div>
<div><a href="/modelos/taos"><img src="/taos.webp"><h3>Taos</h3><p>Desde USD 33.990</p></a></div>`;
const brand: NewCarSite = {
  id: "vw", kind: "marca", name: "Volkswagen Uruguay", origin: "https://www.volkswagen.com.uy", brand: "Volkswagen",
  pages: ["/"], cards: ["{url:/modelos/}|{pic}|{name}|{from}{price}"], versions: ["{version}|{price}(?=|)"],
};
const pagesReader = (pages: Record<string, string | null>, asked: string[] = []): PageReader => async url => {
  asked.push(url);
  const body = pages[url.replace(brand.origin, "")];
  return typeof body === "string" ? { body, failure: null } : { body: null, failure: body === null ? "HTTP 503" : "HTTP 404" };
};

describe("la lectura de un sitio", () => {
  it("valen las versiones de la ficha y, si no se pudo leer, el «desde» de la tarjeta", async () => {
    const result = await readNewCarSite(brand, pagesReader({
      "/": CARDS, "/modelos/polo": "<h2>Track MT</h2><b>USD 18.990</b><h2>Highline AT</h2><b>USD 23.990</b><h2>Ver más</h2><b>USD 1.990</b>",
    }));
    expect(result.offers.map(item => [item.name, item.version, item.priceUsd, item.from, item.url])).toEqual([
      ["Polo", "Track MT", 18_990, false, "https://www.volkswagen.com.uy/modelos/polo"],
      ["Polo", "Highline AT", 23_990, false, "https://www.volkswagen.com.uy/modelos/polo"],
      ["Taos", null, 33_990, true, "https://www.volkswagen.com.uy/modelos/taos"],
    ]);
    expect(result.offers[0]!.picture).toBe("https://www.volkswagen.com.uy/polo.webp");
    expect(result.note).toBe("1 páginas sin leer (/modelos/taos: HTTP 404)");
  });
  it("respeta robots.txt, y sin poder leerlo no entra", async () => {
    const asked: string[] = [];
    const excluded = await readNewCarSite(brand, pagesReader({ "/robots.txt": "User-agent: *\nDisallow: /modelos/", "/": CARDS, "/modelos/polo": "x" }, asked));
    expect(asked.filter(url => url.includes("/modelos/"))).toEqual([]);
    expect(excluded.offers.map(item => item.priceUsd)).toEqual([18_990, 33_990]);
    expect(await readNewCarSite(brand, pagesReader({ "/robots.txt": null, "/": CARDS }))).toMatchObject({ offers: [], requests: 0, note: "robots.txt: HTTP 503" });
  });
  it("un sitio que falla no afecta a los demás", async () => {
    const broken: NewCarSite = { ...brand, id: "roto", read: { list: () => { throw new Error("cambió la página"); } } };
    const reads = await readNewCarSites(pagesReader({ "/": CARDS }), [broken, brand]);
    expect(reads.map(item => [item.site.id, item.offers.length, item.note])).toEqual([
      ["roto", 0, "lector: cambió la página"], ["vw", 2, "2 páginas sin leer (/modelos/polo: HTTP 404)"],
    ]);
  });
  it("una lista partida termina en la primera página que no agrega nada", async () => {
    const asked: string[] = [];
    const paged: NewCarSite = { ...brand, pages: undefined, versions: undefined, paged: { path: page => `/p/${page}`, last: 9 } };
    const result = await readNewCarSite(paged, pagesReader({ "/p/1": CARDS, "/p/2": CARDS, "/p/3": CARDS }, asked));
    expect(result.offers).toHaveLength(2);
    expect(asked.map(url => url.replace(brand.origin, ""))).toEqual(["/robots.txt", "/p/1", "/p/2"]);
  });
});

describe("qué auto es", () => {
  it.each<[Partial<NewCarOffer>, string, string]>([
    [{ brand: "Volkswagen", version: "Highline AT" }, "Volkswagen Polo Highline AT", "polo"],
    // La versión repite el modelo, con la marca adentro del nombre o sin ella.
    [{ name: "Nissan Frontier", version: "NEW FRONTIER 2.3 XE" }, "Nissan FRONTIER 2.3 XE", "frontier"],
    [{ name: "Nissan X-Trail", version: "X-TRAIL ADVANCE" }, "Nissan X-TRAIL ADVANCE", "x-trail"],
    // Nombres de marca que Mercado Libre archiva de otra forma.
    [{ brand: "Haval (GWM)", name: "Jolion", version: "1.5T Elite" }, "GWM Haval Jolion 1.5T Elite", "haval-jolion"],
    [{ name: "GWM HAVAL", version: "NE H6 PHEV DELUXE" }, "GWM Haval H6 PHEV DELUXE", "haval-h6"],
    [{ brand: "JMEV", name: "EV3", version: "Easy" }, "JMC JMEV 3 Easy", "jmev-3"],
    [{ name: "JMC JMEV", version: "JMEV EV2 30KW AT" }, "JMC JMEV 2 30KW AT", "x-jmev-2"],
    [{ brand: "Leapmotor", name: "C10" }, "Leapmotor C10", "c10"],
    // Modelos que Mercado Libre todavía no lista: el nombre sin la versión.
    [{ name: "NEVO Q05", version: "Comfort" }, "NEVO Q05 Comfort", "x-q05"],
    [{ brand: "Riddara", name: "Horizon 4WD Pro" }, "Riddara RD6 Horizon 4WD Pro", "x-rd6"],
    [{ brand: "Farizon", name: "V6E / E6V" }, "Farizon V6E / E6V", "x-v6e"],
    [{ brand: "Deepal", name: "S7", version: "S7 REEV" }, "Deepal S07 REEV", "x-s07"],
    [{ brand: "Mitsubishi", name: "Destinator", version: "Exceed" }, "Mitsubishi Destinator Exceed", "x-destinator"],
  ])("%j", (raw, title, modelId) => {
    expect(read(raw)).toMatchObject({ title, modelId, km: 0, currency: "USD", sellerType: "dealer", dealerName: "Concesionaria X", official: false });
  });

  it("no publica un camión, una moto ni un nombre que no dice qué auto es", () => {
    expect([
      read({ brand: "JMC", name: "N720", version: "2800 CS Chasis" }), read({ brand: "Foton", name: "BJ1045 Box Reefer" }),
      read({ name: "Bajaj Pulsar N125 moto" }), read({ name: "Oferta de diciembre" }),
    ]).toEqual([null, null, null, null]);
  });

  it("un precio sin IVA no es el precio de lista", () => {
    // 22.943 × 1,22 = 27.990; 24.582 × 1,22 = 29.990.
    expect([22_943, 24_582, 47_123, 32_788].map(notTheListPrice)).toEqual([true, true, true, true]);
    expect([18_990, 29_900, 33_450, 25_000, 41_500].map(notTheListPrice)).toEqual([false, false, false, false, false]);
  });

  it("el año que el sitio no dice queda marcado, y el del título pasa a su campo", () => {
    expect(read({ brand: "Volkswagen" })).toMatchObject({ year: 2026, yearInferred: true });
    expect(read({ brand: "Volkswagen", name: "Polo 2027" })).toMatchObject({ title: "Volkswagen Polo", year: 2027, yearInferred: false });
    expect(read({ brand: "Peugeot", name: "2008", version: "GT" })).toMatchObject({ title: "Peugeot 2008 GT", yearInferred: true });
  });

  it("combustible: lo que dice el nombre, lo que dice el sitio y lo que se sabe del modelo, en ese orden", () => {
    expect(read({ brand: "Geely", name: "EX5" })!.fuel).toBe("electrico");
    expect(read({ brand: "Geely", name: "EX5 EM-i", info: "eléctrico" })!.fuel).toBe("hibrido");
    expect(read({ brand: "Hyundai", name: "kona hibrida", info: "eléctrico" })).toMatchObject({ title: "Hyundai Kona Hibrida", fuel: "hibrido" });
    expect(read({ brand: "Nissan", name: "Frontier", version: "2.3 XE TDSL DC", info: "Nafta" })!.fuel).toBe("diesel");
    expect(read({ brand: "Omoda", name: "5", version: "E5 Luxury 155 KW" })!.fuel).toBe("electrico");
    expect(read({ brand: "Deepal", name: "G318", version: "316KW/1.5 REEV" })!.fuel).toBe("hibrido");
    expect(read({ brand: "Toyota", name: "Hilux", version: "SRV" })!.fuel).toBeNull();
  });

  it("una marca es oficial; la misma oferta dicha dos veces es una", () => {
    const { listings, skipped } = identifySite(brand, [
      offer({ name: "Polo", priceUsd: 18_990, from: true }), offer({ name: "Polo", version: "Track", priceUsd: 18_990 }),
      offer({ name: "Polo", version: "Highline", priceUsd: 23_990 }), offer({ name: "Polo", version: "Highline", priceUsd: 22_990 }),
      offer({ name: "Amarok", priceUsd: 47_123 }),
    ], context);
    expect(listings.map(item => [item.id, item.price, item.official, item.source])).toEqual([
      ["vw-volkswagen-polo-track", 18_990, true, "marca"], ["vw-volkswagen-polo-highline", 22_990, true, "marca"],
    ]);
    expect(skipped.map(item => item.name)).toEqual(["Amarok"]);
  });
});

describe("los sitios que publican datos", () => {
  it("AutoStore: sólo los 0 km, con el enlace que usan sus páginas", () => {
    const cars = [
      { slug: "nevo-q05", condicion: "0km", marca: "Nevo", modelo: "Q05", studio: "assets/q05.webp", energia: "Eléctrico", versiones: [{ nombre: "Comfort", precio_usd: 22_990 }, { nombre: "Elite", precio_usd: null }] },
      { slug: "polo-2019", condicion: "usado", marca: "VW", modelo: "Polo", precio_usd: 12_000 },
      { slug: "tera", condicion: "0km", marca: "Volkswagen", modelo: "Tera", anio: 2026, precio_usd: 19_990 },
    ];
    expect(readAutostore(`window.AUTOS = ${JSON.stringify(cars)};`, "https://autostore.com.uy/assets/data.js")).toMatchObject([
      { brand: "Nevo", name: "Q05", version: "Comfort", priceUsd: 22_990, from: false, url: "https://autostore.com.uy/auto.html?m=nevo-q05", picture: "https://autostore.com.uy/assets/q05.webp", info: "Eléctrico" },
      { name: "Tera", version: null, year: 2026, priceUsd: 19_990, from: true },
    ]);
    expect(readAutostore("no es un catálogo", "https://autostore.com.uy/")).toEqual([]);
  });
  it("Hyundai, WooCommerce y Shopping de Autos", () => {
    expect(readHyundaiModel('<script>var modelo_versiones = [{"descripcion":"Kona Safe","precio":"USD 31.990","motor":"1.6"},{"descripcion":"X","precio":""}];</script>', "https://www.hyundai.com.uy/m"))
      .toMatchObject([{ version: "Kona Safe", priceUsd: 31_990, info: "1.6" }]);
    const product = { name: "Onix", permalink: "https://www.fontes.uy/producto/onix/", images: [], categories: [] };
    expect(readWooProducts(JSON.stringify([
      { ...product, prices: { currency_code: "USD", currency_minor_unit: 2, price: "2199000" } }, { ...product, prices: { currency_code: "UYU", price: "900000" } },
    ])).map(item => item.priceUsd)).toEqual([21_990]);
    const page = '<h2>GX3 PRO</h2><h3>GB / MT</h3><img src="/a.jpg"><b>USD 17.990</b><h3>GC / MT</h3><img src="/a.jpg"><b>USD 18.990</b>';
    expect(readShoppingDeAutos(page, "https://shoppingdeautos.uy/0km/0km-geely/").map(item => [item.brand, item.name, item.version, item.priceUsd]))
      .toEqual([["Geely", "GX3 PRO", "GB MT", 17_990], ["Geely", "GX3 PRO", "GC MT", 18_990]]);
  });
});

describe("los sitios declarados", () => {
  it("cada uno tiene su id y puede publicar enlaces y fotos de su propio servidor", () => {
    expect(new Set(NEW_CAR_SITES.map(site => site.id)).size).toBe(NEW_CAR_SITES.length);
    for (const site of NEW_CAR_SITES) {
      expect(safeSourcePermalink(site.kind, `${site.origin}/modelos/x?m=1`), site.id).toBeTruthy();
      expect(safeSourcePicture(site.kind, `${site.origin}/x.webp`), site.id).toBeTruthy();
      expect(carKeyFor(site.kind, `${site.id}-polo-2026`)).toMatch(/^(?:oficial|conce)-[a-z0-9-]{3,90}$/);
      for (const source of [...(site.cards ?? []), ...(site.versions ?? [])]) expect(() => pattern(source), `${site.id}: ${source}`).not.toThrow();
    }
  });
  it("nada fuera de la lista: ni otro servidor, ni http, ni un texto pegado", () => {
    expect([
      safeSourcePermalink("marca", "https://byd.com.uy.evil.com/x"), safeSourcePermalink("marca", "http://byd.com.uy/x"),
      safeSourcePermalink("marca", 'https://byd.com.uy/x" onclick="y'), safeSourcePermalink("concesionaria", "https://byd.com.uy/x"),
      safeSourcePicture("concesionaria", "https://s3.amazonaws.com/x.jpg"),
    ]).toEqual([null, null, null, null, null]);
    for (const { links, pictures } of Object.values(NEW_CAR_HOSTS)) expect(new Set([...links, ...pictures]).size).toBe(links.length + pictures.length);
  });
});

describe("harvestNewCarWebs", () => {
  it("lo que un sitio calla del combustible lo dicen los demás, y una foto ajena no viaja", async () => {
    const site = (id: string, html: string): NewCarSite => ({
      id, kind: "marca", name: id, origin: "https://nevo.com.uy", brand: "Nevo", pages: [`/${html}`], cards: ["{pic}|{name}|{info}|{price}"],
    });
    const page = (picture: string, info: string): string => `<img src="${picture}"><h3>Q05</h3><p>${info}</p><b>USD 22.990</b>`;
    const pages: Record<string, string> = {
      a: page("https://otro.com/q05.jpg", "Sin datos"), b: page("/q05.jpg", "Eléctrico"), c: page("/q05.jpg", "Eléctrico"), d: page("/q05.jpg", "Eléctrico"),
    };
    const { listings, sites } = await harvestNewCarWebs({
      readPage: async url => ({ body: pages[url.split("/").pop()!] ?? null, failure: "HTTP 404" }), known: KNOWN, vocabularies: [], now: NOW,
      sites: Object.keys(pages).map(id => site(id, id)),
    });
    expect(listings.map(item => [item.id, item.fuel, item.picture, item.pictureCount])).toEqual([
      ["a-nevo-q05", "electrico", null, null], ...["b", "c", "d"].map(id => [`${id}-nevo-q05`, "electrico", "https://nevo.com.uy/q05.jpg", 1]),
    ]);
    expect(sites[0]).toEqual({ id: "a", name: "a", offers: 1, listings: 1, requests: 1, note: null });
  });
});
