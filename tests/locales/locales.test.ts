import { describe, expect, it } from "vitest";
import type { DepositoReading } from "../../classes/depositos/types";
import { mlDeadline } from "../../classes/locales/harvest";
import { fitPrices, measurePrices, priceOf, type PricedShop, type PriceZone } from "../../classes/locales/priceModel";
import { isShop } from "../../classes/locales/shop";
import { shopSaleChanges } from "../../classes/locales/store";
import type { ShopSale } from "../../classes/locales/types";
import { buildShopSales } from "../../classes/locales/ventas";

describe("isShop", () => {
  it.each([
    ["Local comercial en Pocitos", true],
    ["Local con depósito y baño", true],
    ["Amplio salón con vidriera", true],
    ["Esquina ideal farmacia", true],
    ["Depósito con local al frente", false],
    ["Oficina en el Centro", false],
    ["Galpón industrial", false],
    ["Local: fondo de comercio, se vende llave", false],
    ["ALQUILADO - Local en Cordón", false],
    ["Local por hora", false],
  ])("%s", (title, expected) => expect(isShop(title)).toBe(expected));
});

const reading = (over: Partial<DepositoReading>): DepositoReading =>
  ({
    id: "infocasas-1", source: "infocasas", op: "venta", url: "https://x.uy/1", title: "Local comercial", description: "", amount: 100_000, currency: "USD",
    commonExpenses: null, builtM2: 50, m2: 50, landM2: null, bathrooms: null, department: "Montevideo", place: "Cordón", within: "", images: [],
    sellerName: "", sellerKey: "", sellerType: "inmobiliaria", ownerDirect: false, publishedAt: null, observedAt: "2026-12-30T10:00:00.000Z", ...over,
  });

describe("buildShopSales", () => {
  it("deja una fila por local aunque esté en dos portales", () => {
    const rows = buildShopSales([reading({ id: "casasweb-9", source: "casasweb" }), reading({})], 40);
    expect(rows.map(({ id }) => id)).toEqual(["infocasas-1"]);
  });
  it("dos del mismo edificio, con el mismo precio, son dos", () => {
    expect(buildShopSales([reading({ title: "Local 1" }), reading({ id: "infocasas-2", title: "Local 2" })], 40)).toHaveLength(2);
  });
  it("sin precio, sin superficie o si no es un local, no entra", () => {
    expect(buildShopSales([reading({ amount: null }), reading({ builtM2: null, m2: null }), reading({ title: "Galpón" })], 40)).toEqual([]);
  });
});

describe("el modelo de precios", () => {
  const zones: PriceZone[] = ["caro", "barato", "vacio"].map((id, i) => ({ id, kind: "barrio", lat: -34.9, lng: -56.2 + i * 0.01 }));
  // El m² baja 20 % cada vez que se duplica el tamaño; el barrio caro pide el doble.
  const shops: PricedShop[] = ["caro", "barato"].flatMap((zone, z) =>
    Array.from({ length: 80 }, (_, i) => {
      const m2 = 20 + i * 2;
      return { zone, m2, price: (z ? 400 : 800) * m2 * (m2 / 50) ** Math.log2(0.8) };
    })
  );
  const model = fitPrices(shops, zones);
  it("separa la zona del tamaño", () => {
    expect(priceOf(model, "caro", 100)! / priceOf(model, "barato", 100)!).toBeGreaterThan(1.9);
    expect(priceOf(model, "caro", 100)! / 100 / (priceOf(model, "caro", 50)! / 50)).toBeCloseTo(0.8, 2);
    expect(measurePrices(shops, zones).typical).toBeLessThan(5);
  });
  it("una zona sin avisos vale entre sus vecinas, y una desconocida no vale nada", () => {
    const { perM2, sample } = model.zones.get("vacio")!;
    expect(sample).toBe(0);
    expect(perM2).toBeGreaterThan(400);
    expect(perM2).toBeLessThan(800);
    expect(priceOf(model, "otra", 50)).toBeNull();
  });
  it("un precio disparatado no mueve la zona", () => {
    const odd = fitPrices([...shops, { zone: "barato", m2: 50, price: 50 * 40_000 }], zones);
    expect(odd.zones.get("barato")!.perM2 / model.zones.get("barato")!.perM2).toBeCloseTo(1, 1);
  });
  it("con pocos avisos no estima", () => expect(() => fitPrices(shops.slice(0, 50), zones)).toThrow("no alcanza"));
});

describe("shopSaleChanges", () => {
  const row = (id: string, priceUsd = 1): ShopSale => ({ id, source: "infocasas", url: "", title: "", priceUsd, m2: 1, department: "", place: "", geo: null, image: null });
  const day = "2026-12-30T05:13:00.000Z";
  it("escribe lo que cambió y conserva cuándo se vio por primera vez", () => {
    const first = shopSaleChanges([row("a"), row("b")], [], day).changed;
    const next = shopSaleChanges([row("a"), row("b", 2)], first, "2026-12-31T05:13:00.000Z");
    expect(next.same).toEqual(["a"]);
    expect(next.changed).toMatchObject([{ id: "b", firstSeen: day, lastSeen: "2026-12-31T05:13:00.000Z" }]);
  });
  it("una lectura flaca no pisa la anterior", () => {
    const stored = shopSaleChanges(["a", "b", "c"].map(id => row(id)), [], day).changed;
    expect(() => shopSaleChanges([row("a")], stored, day)).toThrow("se conservan");
    expect(() => shopSaleChanges([], [], day)).toThrow();
  });
});

it("Mercado Libre sólo se lee en su hueco del puente", () => {
  const at = (minute: string) => mlDeadline(new Date(`2026-12-30T05:${minute}:30Z`));
  expect(at("13")).toBe(Date.parse("2026-12-30T05:22:00Z"));
  expect(at("12")).toBeNull();
  expect(at("20")).toBeNull();
});
