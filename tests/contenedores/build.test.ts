import { describe, expect, it } from "vitest";
import { ATTR, buildContenedores, classifyContainer, homeM2, summaryOf } from "../../classes/contenedores/build";
import type { RetailListing } from "../../classes/retail/types";

let id = 0;
const listing = (title: string, price: number, over: Partial<RetailListing> = {}): RetailListing => ({
  listingId: `ml:MLU${++id}`, source: "mercadolibre", sellerKey: "ml:1", sellerName: "Vendedor", channel: "marketplace",
  title, url: `https://example.test/${id}`, price, currency: "USD", condition: "new", available: true, image: null, brand: "", model: "",
  catalogId: null, attributes: {}, rating: null, ratingCount: 0, location: null, freeShipping: null, officialStore: false,
  observedAt: "2026-12-26T12:00:00.000Z", ...over,
});
const facebook = (title: string, price: number, over: Partial<RetailListing> = {}) =>
  listing(title, price, { source: "facebook", currency: "UYU", condition: "used", listingId: `fb:${++id}`, ...over });
const USD = 40;

describe("la moneda de Marketplace", () => {
  it("un número imposible en pesos y normal en dólares se lee en dólares, marcado", () => {
    const read = classifyContainer(facebook("Casa contenedor 2 dormitorios", 26_500), USD);
    expect(read).toMatchObject({ kind: "casa", op: "venta", listing: { currency: "USD", attributes: { CURRENCY_INFERRED: "1" } } });
  });
  it("si el título dice dólares no es una deducción", () => {
    const read = classifyContainer(facebook("Contenedor 20 pies US$ 2.500", 2_500), USD);
    expect(read).toMatchObject({ listing: { currency: "USD" } });
    expect("listing" in read && read.listing.attributes.CURRENCY_INFERRED).toBeUndefined();
  });
  it("un precio que cierra en pesos queda en pesos", () => {
    expect(classifyContainer(facebook("Contenedor Reformado ideal para negocio", 160_000), USD)).toMatchObject({ kind: "modulo", listing: { currency: "UYU", price: 160_000 } });
  });
  it("un señuelo se descarta, una casa sin terminar no", () => {
    expect(classifyContainer(facebook("Casa contenedor", 2_700), USD)).toEqual({ drop: "precio" });
    expect(classifyContainer(facebook("Casa contenedor sin terminar", 3_500), USD)).toMatchObject({ kind: "casa" });
    expect(classifyContainer(facebook("Contenedor", 1), USD)).toEqual({ drop: "precio" });
  });
});

describe("buildContenedores", () => {
  it("un alquiler mensual no entra en la banda de las ventas", () => {
    const { rows } = buildContenedores(
      [
        ...[7_950, 8_000, 8_200, 8_400, 9_000, 9_500, 8_100, 8_600].map((price, n) => listing(`Oficina contenedor ${n}`, price)),
        listing("Oficinas En Contendores 20 Y 40 Pies", 250, { attributes: { [ATTR.mlCategory]: "MLU6395" } }),
      ],
      USD
    );
    const rent = rows.find((row) => row.op === "alquiler")!;
    expect(rent).toMatchObject({ category: "modulo-alquiler", kind: "modulo", suspect: false, priceUsd: 250 });
    expect(rows).toHaveLength(9);
  });

  it("una casa con terreno va aparte y no mueve el precio típico de la casa", () => {
    const homes = [9_500, 9_900, 11_900, 15_000, 17_350, 16_000, 14_000, 12_500].map((price, n) => listing(`Casa contenedor modelo ${n}`, price));
    const { rows } = buildContenedores([...homes, listing("Terreno De 515 M2 Con Casa Contenedor", 155_000)], USD);
    expect(rows.find((row) => row.land)).toMatchObject({ category: "casa-con-terreno", suspect: false });
    expect(summaryOf(rows).find((row) => row.dim === "total")).toMatchObject({ kind: "casa", n: 8, minUsd: 9_500 });
  });

  it("una casa ubicada en un lugar no cuenta para el precio típico, aunque no diga «terreno»", () => {
    const homes = [9_500, 9_900, 11_900, 15_000, 17_350].map((price, n) => listing(`Casa contenedor modelo ${n}`, price));
    const { rows } = buildContenedores(
      [...homes, listing("En San Luis, casa contenedor", 60_000), listing("Casa contenedor 1 dormitorio", 45_000, { attributes: { [ATTR.area]: "450" } })],
      USD
    );
    expect(rows.filter((row) => row.sited)).toHaveLength(2);
    expect(rows.filter((row) => row.sited).every((row) => row.land === null && row.category === "casa-con-terreno" && !row.suspect)).toBe(true);
    expect(summaryOf(rows).find((row) => row.dim === "total")).toMatchObject({ n: 5 });
  });

  it("ni el teléfono del título ni el nombre de un particular salen en la fila", () => {
    const { rows } = buildContenedores(
      [
        listing("Contenedor 20 pies, llamar 099 123 456", 2_000, { sellerKey: "ml:n:juan-perez", sellerName: "Juan Pérez" }),
        listing("Contenedor 40 pies", 2_900, { sellerKey: "ml:7", sellerName: "Tienda X", officialStore: true }),
      ],
      USD
    );
    const [person, shop] = [rows.find((row) => !row.officialStore)!, rows.find((row) => row.officialStore)!];
    expect(JSON.stringify(person)).not.toMatch(/123|juan/i);
    expect(person).toMatchObject({ title: "Contenedor 20 pies", sellerName: "Mercado Libre" });
    expect(shop.sellerName).toBe("Tienda X");
  });

  it("dos vendedores distintos con el mismo título y precio son dos ofertas", () => {
    const same = (sellerKey: string) => listing("Contenedor 40 pies", 2_900, { sellerKey });
    expect(buildContenedores([same("ml:1"), same("ml:2")], USD).rows).toHaveLength(2);
    expect(buildContenedores([same("ml:1"), same("ml:unknown")], USD).rows).toHaveLength(1);
  });

  it("lo que el título da por vendido o alquilado no se publica", () => {
    expect(classifyContainer(listing("VENDIDO contenedor 20 pies", 2_000), USD)).toEqual({ drop: "terminado" });
  });

  it("el mismo aviso repetido cuenta una vez", () => {
    const { rows, dropped } = buildContenedores([listing("Contenedor 40 pies", 2_900), listing("Contenedor 40 Pies", 2_900)], USD);
    expect(rows).toHaveLength(1);
    expect(dropped.repetido).toBe(1);
  });

  it("toma de la ficha de Mercado Libre lo que el título no dice", () => {
    const { rows } = buildContenedores(
      [listing("Casa contenedor", 16_000, { attributes: { [ATTR.area]: "30", [ATTR.bedrooms]: "1", [ATTR.department]: "Canelones", [ATTR.neighborhood]: "Atlántida" } })],
      USD
    );
    expect(rows[0]).toMatchObject({ m2: 30, bedrooms: 1, department: "Canelones", neighborhood: "Atlántida", fromPrice: false, plusVat: false });
  });
});

describe("lo que aclara el rubro o el título", () => {
  it("un «contenedor» en alquiler de apartamentos es una casa", () => {
    const read = classifyContainer(listing("Alquiler De Contenedor A Pasos De Giannattasio", 19_500, { currency: "UYU", attributes: { [ATTR.mlCategory]: "MLU1473" } }), USD);
    expect(read).toMatchObject({ kind: "casa", op: "alquiler" });
  });
  it("«1 o 2 dormitorios» no toma el número de la ficha", () => {
    const read = classifyContainer(listing("Casa Contenedor 1 O 2 Dormitorios", 14_700, { attributes: { [ATTR.bedrooms]: "2" } }), USD);
    expect(read).toMatchObject({ kind: "casa", ficha: { bedrooms: null } });
  });
  it("el IVA que el título deja afuera", () => {
    const { rows } = buildContenedores([listing("Contenedores 40hc Semi Nuevos Usd 3300 + Iva", 3_300), listing("Contenedor 20 pies", 2_000)], USD);
    expect(rows.map((row) => row.plusVat).sort()).toEqual([false, true]);
  });
  it("un terreno nombrado después de «ideal» deja la casa fuera del precio típico", () => {
    const { rows } = buildContenedores([listing("Casa contenedor ideal para descanso, con terreno propio", 45_000)], USD);
    expect(rows[0]).toMatchObject({ land: true, category: "casa-con-terreno" });
  });
});

describe("summaryOf", () => {
  it("deja afuera las monedas deducidas y no publica con menos de cinco avisos", () => {
    const { rows } = buildContenedores(
      [
        ...[2_800, 2_900, 3_000, 3_100].map((price, n) => listing(`Contenedor 40 pies modelo ${n}`, price)),
        ...[2_500, 2_600].map((price, n) => facebook(`Contenedor 40 pies ${n}`, price)),
      ],
      USD
    );
    expect(rows.filter((row) => row.currencyInferred)).toHaveLength(2);
    expect(summaryOf(rows)).toEqual([]);
  });
  it("la superficie de una casa sale de sus contenedores cuando no la dice", () => {
    expect(homeM2({ m2: null, feet: 40, modules: 2 })).toBe(60);
    expect(homeM2({ m2: null, feet: 20, modules: null })).toBe(15);
    expect(homeM2({ m2: 44.5, feet: 40, modules: 2 })).toBe(44.5);
    expect(homeM2({ m2: null, feet: null, modules: null })).toBeNull();
  });
});
