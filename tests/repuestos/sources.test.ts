import fs from "node:fs";
import path from "node:path";
import { describe, expect, it, vi } from "vitest";
import { gilPrice, harvestGil, parseGilPage } from "../../classes/repuestos/sources/gil";
import { harvestMlParts, mlPartsUrl, type MlPartsPage } from "../../classes/repuestos/sources/mercadolibre";
import { WOO_PARTS_STORES, harvestWooParts, wooPartsOf } from "../../classes/repuestos/sources/woo";

const gilHtml = fs.readFileSync(path.join(__dirname, "fixtures/gil-page.html"), "utf8");

describe("Autopartes Gil", () => {
  it("reads a real page of the public listing", () => {
    const page = parseGilPage(gilHtml);
    expect(page.lastPage).toBe(1236);
    expect(page.parts).toHaveLength(4);
    expect(page.parts[1]).toMatchObject({
      sourceId: "29415", brand: "Citroen", carText: "CITROEN XSARA PICASSO 2.0 HDI CAT (RHY / DW10TD)",
      yearText: "1999-2011", oem: "9636818480", price: 24000, currency: "UYU", condition: "usado", sellerName: "Autopartes Gil",
    });
    expect(page.parts[1]!.url).toMatch(/^https:\/\/autopartesgil\.com\/producto\//);
    expect(page.parts[1]!.image).toMatch(/^https:\/\/cdn\.autopartesgil\.com\//);
    expect(page.parts[0]).toMatchObject({ systemHint: "carroceria", oem: null, sourceId: "19023" });
    // «AERO JUEGO LLANTAS» no es la marca de un auto.
    expect(page.parts[3]!.brand).toBeNull();
  });

  it.each([["$U 18.000", 18000, "UYU"], ["$U 950", 950, "UYU"], ["U$S 1.250,50", 1250.5, "USD"]])("%s", (text, amount, currency) =>
    expect(gilPrice(text)).toEqual({ amount, currency }));
  it("no price is no price", () => expect(gilPrice("Consultar")).toBeNull());

  it("resumes where it stopped, wraps at the last page and saves by batches", async () => {
    const asked: string[] = [];
    const saved: Array<[number, number]> = [];
    const result = await harvestGil({
      startPage: 1235, maxPages: 4, gapMs: 0, maxDurationMs: 60_000, batchPages: 2,
      onBatch: async (parts, next) => { saved.push([parts.length, next]); },
      fetchPage: async url => { asked.push(url.replace("https://autopartesgil.com/productos/", "")); return gilHtml; },
    });
    expect(asked).toEqual(["page/1235/", "page/1236/", "", "page/2/"]);
    expect(saved).toEqual([[8, 1], [8, 3]]);
    expect(result).toMatchObject({ nextPage: 3, read: 16, ok: true });
  });

  it("a redesign that leaves no cards is a failure, not an empty catalogue", async () => {
    const onBatch = vi.fn();
    const result = await harvestGil({ startPage: 1, maxPages: 50, gapMs: 0, maxDurationMs: 60_000, onBatch, fetchPage: async () => "<html></html>" });
    expect(result).toMatchObject({ ok: false, requests: 4, note: "el listado dejó de contestar" });
    expect(onBatch).not.toHaveBeenCalled();
  });
});

describe("tiendas WooCommerce", () => {
  const [aler, diego] = WOO_PARTS_STORES;
  const product = (over: object) => ({
    id: 1, name: "Faro Niebla X50 Izquierdo", permalink: "https://www.grupoaler.com/producto/x/", is_in_stock: true,
    prices: { price: "3050", currency_code: "UYU", currency_minor_unit: 0 }, images: [{ src: "https://www.grupoaler.com/a.jpg" }],
    categories: [{ name: "LIFAN" }, { name: "LIFAN X50" }, { name: "Óptica e iluminación" }], ...over,
  });

  it("Aler: brand and models are its own categories", () => {
    expect(wooPartsOf([product({ categories: [{ name: "LIFAN" }, { name: "LIFAN 530" }, { name: "LIFAN X50" }, { name: "Vidrios y espejos" }] })], aler!)[0])
      .toMatchObject({ brand: "LIFAN", carText: "LIFAN / LIFAN 530 / LIFAN X50", systemHint: "vidrios", price: 3050, condition: "nuevo" });
    expect(wooPartsOf([product({ categories: [{ name: "FAW" }, { name: "Motor y refrigeración" }] })], aler!)[0]).toMatchObject({ brand: "FAW", systemHint: "motor" });
    expect(wooPartsOf([product({ is_in_stock: false })], aler!)).toEqual([]);
  });

  it("Diego: the minor unit is honoured and the category is not a brand", () => {
    expect(wooPartsOf([product({ name: "Condensador Hyundai Accent 95/96", prices: { price: "499000", currency_code: "UYU", currency_minor_unit: 2 }, categories: [{ name: "Condensadores" }, { name: "Climatización" }] })], diego!)[0])
      .toMatchObject({ price: 4990, brand: null, carText: null, systemHint: "climatizacion" });
  });

  it("stops at the short page and says when the store stopped answering", async () => {
    const full = JSON.stringify(Array.from({ length: 100 }, (_, index) => product({ id: index + 1 })));
    const pages = [full, JSON.stringify([product({ id: 200 })])];
    const done = await harvestWooParts(aler!, { gapMs: 0, maxDurationMs: 60_000, fetchPage: async () => pages.shift() ?? null });
    expect(done).toMatchObject({ requests: 2, ok: true, note: null });
    expect(done.parts).toHaveLength(101);
    expect(await harvestWooParts(aler!, { gapMs: 0, maxDurationMs: 60_000, fetchPage: async () => null })).toMatchObject({ ok: false, note: "sin respuesta en la página 1" });
  });
});

describe("Mercado Libre", () => {
  const page = (brandId: string | null, titles: string[], total = titles.length): MlPartsPage => ({
    paging: { total },
    filters: [{ id: "ITEM_CONDITION", values: [{ id: "2230581" }] }, ...(brandId ? [{ id: "BRAND", values: [{ id: brandId }] }] : [])],
    available_filters: [{ id: "BRAND", values: [{ id: "60249", name: "Fiat" }, { id: "60279", name: "Peugeot" }, { id: "999", name: "Bosch" }] }],
    results: titles.map((title, index) => ({
      id: `MLU${brandId ?? 0}${index}`, title, permalink: "https://articulo.mercadolibre.com.uy/MLU-1", condition: "Usado", price: { amount: 100, currency: "UYU" },
    })),
  });
  const options = { gapMs: 0, maxDurationMs: 60_000, isCarBrand: (name: string) => name !== "Bosch" };

  it("goes brand by brand from the cursor, skipping brands of parts", async () => {
    const asked: string[] = [];
    const result = await harvestMlParts({
      ...options, cursor: "60279",
      fetchPage: async url => { const brand = new URL(url).searchParams.get("BRAND"); asked.push(brand ?? "-"); return page(brand, ["Puerta"]); },
    });
    expect(asked).toEqual(["-", "60279", "60249"]);
    expect(result).toMatchObject({ cursor: null, ok: true });
    expect(result.parts.map(part => part.brand)).toEqual([null, "Peugeot", "Fiat"]);
  });

  it("drops the store that is read from its own site, and anything not used", async () => {
    const own = page(null, ["Modulo Abs", "Farol"]);
    own.results![0]!.seller = { name: "AUTOPARTES GIL" };
    own.results![1]!.condition = "Nuevo";
    own.available_filters = [];
    expect((await harvestMlParts({ ...options, cursor: null, fetchPage: async () => own })).parts).toEqual([]);
  });

  it("a page that ignored the condition or the brand is not a reading, and three stop the run", async () => {
    let calls = 0;
    const result = await harvestMlParts({
      ...options, cursor: null,
      fetchPage: async () => (++calls === 1 ? { ...page(null, ["Puerta"]), available_filters: [{ id: "BRAND", values: ["1", "2", "3", "4"].map(id => ({ id, name: `Marca ${id}` })) }] } : page(null, ["Otra"])),
    });
    expect(calls).toBe(4);
    expect(result).toMatchObject({ note: "el puente dejó de contestar", cursor: "3" });
  });

  it("asks the bridge for used car parts only", () => {
    const params = new URL(mlPartsUrl(50, "60249")).searchParams;
    expect(Object.fromEntries(params)).toMatchObject({ category: "MLU1748", ITEM_CONDITION: "2230581", BRAND: "60249", offset: "50", country: "UY" });
  });
});
