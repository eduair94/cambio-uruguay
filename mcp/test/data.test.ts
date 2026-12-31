import { describe, expect, it } from "vitest";
import { SITE_DATA_KEYS } from "../src/data/registry";
import { datasetRequest, getSiteData } from "../src/data/tool";
import { MAX_CHARS, sectionOf, viewOf, type Json } from "../src/data/view";
import type { SiteApi } from "../src/site";

const siteWith = (answer: Json) => {
  const calls: { path: string; query: unknown }[] = [];
  const site = {
    get: async (path: string, query: unknown) => (calls.push({ path, query }), answer),
    post: async () => {
      throw new Error("no");
    },
  } as unknown as SiteApi;
  return { site, calls };
};

describe("the request", () => {
  it("fills the address, sends the rest and takes a value without its accent", () => {
    expect(datasetRequest("auto-repuestos", ["modelo=toyota-corolla", "year=2015"])).toEqual({
      path: "/api/cars/repuestos/toyota-corolla",
      query: { year: "2015" },
      page: "/autos-usados-uruguay/precios/toyota-corolla",
    });
    expect(datasetRequest("donde-vivir", ["operacion=Alquilar"]).query).toEqual({ operacion: "alquilar" });
    expect(datasetRequest("inmobiliaria", ["key=infocasas:9"]).path).toBe("/api/agencies/infocasas%3A9");
    expect(datasetRequest("marcas-hogar", ["value=heladera"]).query).toEqual({ family: "hogar-marca", key: "categoria", value: "heladera" });
    expect(datasetRequest("modelo-movilidad", ["slug=x", "categoria=bicicleta-electrica"]).page).toBe("/bicicletas-electricas-uruguay/x");
  });

  it("writes a department as its route wants it, and refuses one that does not exist", () => {
    expect(datasetRequest("donde-vivir", ["departamento=cerro largo"]).query).toEqual({ departamento: "Cerro Largo" });
    expect(datasetRequest("serie-de-mercado", ["mercado=alquiler", "departamento=Paysandú"]).query.departamento).toBe("paysandu");
    expect(() => datasetRequest("donde-vivir", ["departamento=Maldonaldo"])).toThrow("Maldonado");
  });

  it("refuses what the site would ignore, and says what goes there", () => {
    expect(() => datasetRequest("tasar-auto", ["modelo=toyota-corolla"])).toThrow("le falta anio");
    expect(() => datasetRequest("tasar-auto", ["year=2015"])).toThrow('no tiene el parámetro "year"');
    expect(() => datasetRequest("armar-pc", ["uso=minar"])).toThrow("juegos | trabajo");
    expect(() => datasetRequest("combustibles", ["toString=1"])).toThrow("ninguno");
    for (const key of ["../me/profile", "a/b", "..", "a?b"]) expect(() => datasetRequest("venta-aviso", [`key=${key}`])).toThrow("no sirve");
  });
});

describe("the view", () => {
  const months = Array.from({ length: 60 }, (_, i) => ({ month: `${2021 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, "0")}`, value: i }));

  it("keeps the newest rows of a series, and any row that is asked for", () => {
    const { value, cuts } = viewOf({ months });
    expect((value as any).months.at(-1).value).toBe(59);
    expect(cuts).toEqual([{ section: "months", total: 60, shown: 20, newest: true }]);
    expect((viewOf({ months }, { offset: 0, limit: 2 }).value as any).months.map((m: any) => m.value)).toEqual([0, 1]);
  });

  it("finds rows without minding accents, in lists and in objects used as lists", () => {
    const named = Object.fromEntries(Array.from({ length: 50 }, (_, i) => [`casa_${i}`, { city: i === 7 ? "Paysandú" : "Salto" }]));
    expect(viewOf(named, { find: "paysandu" }).value).toEqual({ casa_7: { city: "Paysandú" } });
    expect(viewOf({ total: 2, rows: [{ a: "Gales" }, { a: "Otro" }] }, { find: "gales" }).value).toEqual({ total: 2, rows: [{ a: "Gales" }] });
  });

  it("always fits, and names what it left out", () => {
    const big = { rows: Array.from({ length: 300 }, (_, i) => ({ id: i, text: "x".repeat(900), inner: Array.from({ length: 40 }, (_, j) => ({ j, more: "y".repeat(200) })) })) };
    const { value, cuts } = viewOf(big);
    expect(JSON.stringify(value).length).toBeLessThanOrEqual(MAX_CHARS);
    expect(cuts.some((cut) => cut.section === "rows" && cut.total === 300)).toBe(true);
  });

  it("names a row by its place in the whole answer, also after a search", () => {
    const inner = (city: string) => Array.from({ length: 30 }, (_, i) => ({ city, i }));
    const answer = { rows: Array.from({ length: 50 }, (_, i) => ({ name: i === 37 ? "Gales" : "otra", inner: inner(`c${i}`) })) };
    const { cuts } = viewOf(answer, { find: "gales" });
    expect(cuts).toEqual([{ section: "rows.37.inner", total: 30, shown: 20 }]);
    expect((sectionOf(answer, cuts[0]!.section) as any)[0].city).toBe("c37");
  });

  it("names a text it cut, which is read whole by its section", () => {
    const text = `${"a".repeat(9_000)}fin`;
    const answer = { rows: [{ text }] };
    expect(viewOf(answer).clipped).toBe("rows.0.text");
    const first = viewOf(text, { section: "rows.0.text" });
    const last = viewOf(text, { section: "rows.0.text", offset: first.next });
    expect(`${first.value}${last.value}`).toBe(text);
    expect(last.next).toBeUndefined();
  });

  it("drops photos and empty data, and leaves zero", () => {
    expect(viewOf({ image: "https://x", _id: "1", price: 0, note: null } as Json).value).toEqual({ price: 0 });
  });
});

describe("get_site_data", () => {
  it("lists every dataset with its parameters, or only the ones that match", async () => {
    const { site, calls } = siteWith(null);
    expect((await getSiteData(site, {})).data.datasets).toHaveLength(SITE_DATA_KEYS.length);
    const { text } = await getSiteData(site, { find: "moto" });
    expect(text).toContain("tasar-moto");
    expect(text).not.toContain("combustibles");
    expect(calls).toEqual([]);
  });

  it("answers a section with its page and how to go on", async () => {
    const { site } = siteWith({ data: { models: Array.from({ length: 30 }, (_, i) => ({ name: `m${i}` })) } });
    const out = await getSiteData(site, { dataset: "autos-reventa", section: "data.models" });
    expect(out.text).toContain("https://cambio-uruguay.com/mejores-autos-para-revender-uruguay");
    expect(out.text).toContain("data.models (20 de 30)");
    await expect(getSiteData(site, { dataset: "autos-reventa", section: "nada" })).rejects.toThrow("Secciones: data");
  });

  it("says when the site sent one page of many, and how to get the next one", async () => {
    const { site } = siteWith({ items: [{ name: "Gol" }], total: 90, page: 2, perPage: 1 });
    const { text, data } = await getSiteData(site, { dataset: "autos-vendidos", find: "corolla" });
    expect(text).toContain("1 de 90 filas. Las siguientes: params page=3.");
    expect(text).toContain("nada más que en esta página");
    expect(data.total).toBe(90);
    const { site: last } = siteWith({ issues: [{ day: "x" }], total: 31, offset: 30, limit: 30 });
    expect((await getSiteData(last, { dataset: "newsletters" })).text).not.toContain("Las siguientes");
  });

  it("warns about a value the site did not take", async () => {
    const { site } = siteWith({ query: { rubro: "", zona: "pocitos" }, rows: [] });
    const { text, data } = await getSiteData(site, { dataset: "donde-abrir-negocio", params: ["rubro=panaderia", "zona=Pocitos"] });
    expect(text).toContain("no reconoció rubro=panaderia");
    expect(data.ignored).toEqual(["rubro"]);
  });
});
