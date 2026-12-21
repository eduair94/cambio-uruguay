import { describe, expect, it } from "vitest";
import { buildCarDictionary } from "../../classes/autos/catalog/dictionary";
import { buildPartRow, cleanPartTitle, honestPrice, isWholeVehicle, publishedPartUrl } from "../../classes/repuestos/build";
import type { RawPart } from "../../classes/repuestos/types";

const car = (brand: string, model: string) => ({ source: "mercadolibre" as const, brandId: brand, brand, modelId: `${brand}-${model}`, model });
const dictionary = buildCarDictionary([
  car("Peugeot", "206"), car("Peugeot", "207"), car("Peugeot", "208"), car("Peugeot", "2008"), car("Peugeot", "307"),
  car("Fiat", "Uno"), car("Fiat", "Palio"), car("Fiat", "Siena"), car("Renault", "12"), car("Renault", "Clio"), car("Renault", "Megane"),
  car("Citroën", "Xsara"), car("Citroën", "Xsara Picasso"), car("Hyundai", "Accent"), car("Lifan", "X60"), car("Chevrolet", "Corsa"),
], []);
const context = { dictionary, usdUyu: 40, maxYear: 2027 };
const raw = (over: Partial<RawPart>): RawPart => ({
  source: "gil", sourceId: "19023", title: "Puerta", url: "https://autopartesgil.com/producto/x/", image: null,
  price: 5500, currency: "UYU", condition: "usado", ...over,
});

describe("buildPartRow", () => {
  it("links the part to the car directory's model, years and piece", () => {
    const row = buildPartRow(raw({
      title: "Cremallera Direccion Hidraulica Citroën Xsara Picasso 1999-2011", carText: "CITROEN XSARA PICASSO 2.0 HDI CAT (RHY / DW10TD)",
      yearText: "1999-2011", oem: "9643 2583 80", sellerName: "Autopartes Gil",
    }), context)!;
    expect(row).toMatchObject({
      listingId: "gil-19023", kind: "pieza", brandSlug: "citroen", modelSlugs: ["citroen-xsara-picasso"],
      yearFrom: 1999, yearTo: 2011, piece: "cremallera", system: "suspension", priceUyu: 5500, oem: "9643258380",
    });
    expect(row.words).toEqual(expect.arrayContaining(["cremallera", "xsara", "9643258380"]));
  });

  it("the shop's grey placeholder is not a photo", () => {
    const image = (value: string) => buildPartRow(raw({ title: "Puerta Fiat Uno", image: value }), context)!.image;
    expect(image("https://cdn.autopartesgil.com/woocommerce-placeholder-600x600.png")).toBeNull();
    expect(image("https://cdn.autopartesgil.com/2026/09/puerta.jpg")).toBe("https://cdn.autopartesgil.com/2026/09/puerta.jpg");
  });

  it("a part that fits several models is found from any of them", () => {
    expect(buildPartRow(raw({ title: "Farol Trasero Peugeot 206/207" }), context)!.modelSlugs).toEqual(["peugeot-206", "peugeot-207"]);
    expect(buildPartRow(raw({ title: "Radiador Fiat Uno/Palio/Siena 1.4" }), context)!.modelSlugs).toEqual(["fiat-uno", "fiat-palio", "fiat-siena"]);
  });

  it("does not read a model number as a year, nor a year as a model", () => {
    const suv = buildPartRow(raw({ title: "Modulo Abs Peugeot 2008 (--.2013-) 2013 9809312580" }), context)!;
    expect(suv.modelSlugs).toEqual(["peugeot-2008"]);
    expect(suv.yearFrom).toBe(2013);
    const hatch = buildPartRow(raw({ title: "Alternador Peugeot 206 2008" }), context)!;
    expect(hatch.modelSlugs).toEqual(["peugeot-206"]);
    expect(buildPartRow(raw({ title: "Bateria Renault Clio 12 V" }), context)!.modelSlugs).toEqual(["renault-clio"]);
  });

  it("an open range stays open", () => {
    expect(buildPartRow(raw({ title: "Faro Renault Megane", yearText: "desde 2008" }), context)).toMatchObject({ yearFrom: 2008, yearTo: null });
    expect(buildPartRow(raw({ title: "Faro Renault Megane" }), context)).toMatchObject({ yearFrom: null, yearTo: null });
  });

  it("keeps the source's own words when the model is not in the directory", () => {
    const row = buildPartRow(raw({ title: "Guardabarro Peugeot 405", carText: "PEUGEOT 405 GRD", brand: "Peugeot" }), context)!;
    expect(row).toMatchObject({ brandSlug: "peugeot", modelSlugs: [], modelLabel: "PEUGEOT 405 GRD" });
  });

  it("drops what does not name a car brand", () => {
    expect(buildPartRow(raw({ title: "Guantes De Boxeo Deluxe", source: "diego" }), context)).toBeNull();
  });

  it("converts dollars and rejects filler prices", () => {
    expect(buildPartRow(raw({ title: "Puerta Fiat Uno", price: 100, currency: "USD" }), context)!.priceUyu).toBe(4000);
    expect(buildPartRow(raw({ title: "Puerta Fiat Uno", price: 1 }), context)!.priceUyu).toBeNull();
  });

  it("a vehicle sold in pieces never shows a price as if it were the car's", () => {
    const row = buildPartRow(raw({ title: "Hyundai Accent 2011 por partes", source: "mercadolibre", sourceId: "MLU1", url: "https://articulo.mercadolibre.com.uy/MLU-1-x", price: 5000, currency: "USD" }), context)!;
    expect(row).toMatchObject({ kind: "vehiculo", priceUyu: null, price: null, piece: null, yearFrom: 2011, yearTo: 2011 });
  });

  it("the hash changes with the content and not with the reading", () => {
    const one = buildPartRow(raw({ title: "Puerta Fiat Uno" }), context)!;
    expect(buildPartRow(raw({ title: "Puerta Fiat Uno" }), context)!.contentHash).toBe(one.contentHash);
    expect(buildPartRow(raw({ title: "Puerta Fiat Uno", price: 6000 }), context)!.contentHash).not.toBe(one.contentHash);
  });
});

describe("cleanPartTitle", () => {
  it.each([
    ["Honda civic automático 2008 (por partes) 091 996 339", "Honda civic automático 2008 (por partes)"],
    ["Mercedes Benz modelo 126 por partes 0️⃣9️⃣5️⃣3️⃣6️⃣0️⃣9️⃣5️⃣8️⃣", "Mercedes Benz modelo 126 por partes"],
    ["‼Suzuki celerio 🚗 Por partes 🚗‼️ Lascano ruta 15 ‼️ 📞[hidden information]", "Suzuki celerio Por partes Lascano ruta 15"],
    ["Compresor 4&#215;2 &#8211; Nissan", "Compresor 4×2 – Nissan"],
  ])("%s", (title, wanted) => expect(cleanPartTitle(title)).toBe(wanted));

  it("keeps an OEM number", () => {
    expect(cleanPartTitle("Modulo Abs Peugeot 307 Break / Sw (s1) 2002 9657352780")).toContain("9657352780");
  });
});

describe("honestPrice", () => {
  it.each([[1, null], [111, null], [1111, null], [11111, null], [12345, null], [123456, null], [49, null], [100, null], [150, 150], [0, null], [9999, 9999], [800, 800], [5_000_000, null]])(
    "%d → %s", (value, wanted) => expect(honestPrice(value, false)).toBe(wanted));
  it("a shop does sell a $ 17 bolt", () => {
    expect(honestPrice(17, true)).toBe(17);
    expect(honestPrice(1, true)).toBeNull();
  });
});

describe("isWholeVehicle", () => {
  it.each(["Suzuki Vitara Por Partes", "Chevrolet Meriva para repuesto", "Renault logan x partes", "Chevrolet Corsa Para Desguace X Partes", "Audi v6 en desarme"])(
    "yes: %s", title => expect(isWholeVehicle(title)).toBe(true));
  it.each(["Compro autos para desarme", "Puerta Suzuki Vitara", "Repuestos Motor Nissan Zd 30", "Compramos autos chocados para repuestos"])(
    "no: %s", title => expect(isWholeVehicle(title)).toBe(false));
});

describe("publishedPartUrl", () => {
  it("only the source's own https pages", () => {
    expect(publishedPartUrl("gil", "https://autopartesgil.com/producto/x/")).toBe("https://autopartesgil.com/producto/x/");
    expect(publishedPartUrl("gil", "https://evil.example/producto/x/")).toBeNull();
    expect(publishedPartUrl("gil", "javascript:alert(1)")).toBeNull();
    expect(publishedPartUrl("mercadolibre", "https://articulo.mercadolibre.com.uy/MLU-1?x=1#polycard")).toBe("https://articulo.mercadolibre.com.uy/MLU-1");
  });
});
