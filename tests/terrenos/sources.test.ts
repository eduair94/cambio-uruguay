import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import { casaswebSurface, keepCasaswebDetail, readCasaswebLandDetail, readCasaswebLandPage } from "../../classes/terrenos/sources/casasweb";
import { harvestInfoCasasLand, infoCasasLandUrl, readInfoCasasLand, type InfoCasasLandRow } from "../../classes/terrenos/sources/infocasas";
import { readCategory, readFlood } from "../../classes/terrenos/soil";
import { NOW, reading } from "./factory";

const fixture = (name: string) => fs.readFileSync(path.join(__dirname, "fixtures", name), "utf8");
const raw = (over: Record<string, unknown> = {}) => ({
  id: 194763501, operation_type_id: 1, property_type: { id: 3, name: "Terreno" }, title: "Terreno en Ocean Park", description: "Llamar al 099 123 456", link: "/terreno/194763501",
  price: { amount: 50_000, currency: { name: "U$S" } }, m2Terrain: 720, m2: 720, showAddress: true, address: "Calle 1", latitude: -34.88, longitude: -55.05,
  locations: { country: [{ name: "Uruguay" }], state: [{ name: "Maldonado" }], neighbourhood: [{ name: "Ocean Park" }, { name: "Punta Ballena" }] },
  owner: { id: 7, name: "Inmobiliaria Ejemplo", type: "inmobiliaria" }, created_at: "2026-12-20", images: [], ...over,
}) as unknown as InfoCasasLandRow;

describe("InfoCasas", () => {
  it("reads one advert field by field and keeps no phone", () => {
    const land = readInfoCasasLand(raw(), "terrenos", NOW);
    expect(land).toMatchObject({ id: "infocasas:194763501", declared: 720, place: "Ocean Park", area: "Punta Ballena", geo: { lat: -34.88, lng: -55.05 }, publishedAt: "2026-12-20", rural: false });
    expect(JSON.stringify(land)).not.toContain("123 456");
  });
  it("a hidden address keeps neither the point nor the street", () => {
    expect(readInfoCasasLand(raw({ showAddress: false }), "terrenos", NOW)).toMatchObject({ geo: null, address: "" });
  });
  it("sold, paused and priceless adverts are withdrawn; other operations are not land for sale", () => {
    expect(readInfoCasasLand(raw({ sold: true }), "terrenos", NOW)).toBe("withdrawn");
    expect(readInfoCasasLand(raw({ operation_type_id: 2 }), "terrenos", NOW)).toBeNull();
    expect(readInfoCasasLand(raw({ link: "https://otro.com/194763501" }), "terrenos", NOW)).toBeNull();
  });
  it("asks only for addresses its robots.txt allows", () => {
    expect(infoCasasLandUrl("terrenos", "Treinta y Tres", 1)).toBe("https://www.infocasas.com.uy/venta/terrenos/treinta-y-tres?order=3");
    expect(infoCasasLandUrl("chacras-o-campos", "Cerro Largo", 3)).toBe("https://www.infocasas.com.uy/venta/chacras-o-campos/cerro-largo/pagina3?order=3");
    expect(() => infoCasasLandUrl("terrenos", "Springfield", 1)).toThrow();
  });
  it("a portal that stops answering cuts the run short and never looks complete", async () => {
    let asked = 0;
    const harvest = await harvestInfoCasasLand({ mode: "full", fetchPage: async () => { asked++; return null; } });
    expect(harvest).toMatchObject({ complete: false, listings: [] });
    expect(asked).toBeLessThan(20);
  });
});

describe("Casasweb", () => {
  it("reads the cards of the list", () => {
    const page = readCasaswebLandPage(fixture("casasweb_terrenos.html"), NOW);
    expect(page?.total).toBe(585);
    expect(page!.listings.length).toBeGreaterThanOrEqual(3);
    for (const land of page!.listings) expect(land).toMatchObject({ source: "casasweb", rural: false, department: expect.any(String), description: "" });
  });
  it("another page is a failed page, not an empty list", () => {
    expect(readCasaswebLandPage("<html><body>Mantenimiento</body></html>", NOW)).toBeNull();
  });
  it("the advert's own page brings surface with its unit, point and text", () => {
    const card = reading({ id: "casasweb:CW258856", source: "casasweb", url: "https://casasweb.com/VENTA_Terreno_CW258856", amount: 64_000 });
    expect(readCasaswebLandDetail(fixture("casasweb_ficha.html"), card, NOW)).toMatchObject({ declared: 720, amount: 64_000, currency: "USD", detailReadAt: NOW, geo: { lat: expect.any(Number) } });
    expect(readCasaswebLandDetail(fixture("casasweb_ficha.html"), { ...card, id: "casasweb:CW999999" }, NOW)).toBeNull();
  });
  it("keeps a detail while the card says the same", () => {
    const card = reading({ id: "casasweb:CW1", source: "casasweb", lastSeen: NOW }), read = { ...card, description: "propia", detailReadAt: "2026-12-20T00:00:00.000Z" };
    expect(keepCasaswebDetail(read, card).description).toBe("propia");
    expect(keepCasaswebDetail(read, { ...card, amount: 1 }).detailReadAt).toBeUndefined();
    expect(keepCasaswebDetail({ ...read, detailReadAt: "2026-11-01T00:00:00.000Z" }, card).detailReadAt).toBeUndefined();
  });
  it("reads the unit next to the figure", () => {
    expect([casaswebSurface("720 m²"), casaswebSurface("100 ha"), casaswebSurface("consultar")]).toEqual([720, 1_000_000, null]);
  });
});

describe("official maps", () => {
  const plan = (NOMBRE: string) => ({ attributes: { NOMBRE, NOMBRE_INSTRUM: "DIRECTRICES DEPARTAMENTALES DE MALDONADO" } });
  it("names the category only when every plan agrees", () => {
    expect(readCategory({ features: [plan("Categoría Urbano no Consolidado")] })?.category).toBe("urbano");
    expect(readCategory({ features: [plan("Suburbana")] })?.category).toBe("suburbano");
    expect(readCategory({ features: [plan("Rural Productivo"), plan("Suburbana")] })?.category).toBeNull();
    expect(readCategory({ features: [] })).toEqual({ category: null, instrument: "" });
    expect(readCategory({ error: { code: 500 } })).toBeNull();
  });
  it("takes the most severe flood area, and an error is not a dry point", () => {
    expect(readFlood({ results: [{ layerId: 5 }, { layerId: 2 }] })).toBe("alta");
    expect(readFlood({ results: [] })).toBeNull();
    expect(readFlood({ error: {} })).toBeUndefined();
  });
});
