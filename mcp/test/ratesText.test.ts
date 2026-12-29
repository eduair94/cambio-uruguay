import { describe, expect, it } from "vitest";
import type { CambioApi, RateRow } from "../src/api";
import { bestHouseText, convertText, evolutionText, housesText, newsText, ratesText } from "../src/ratesText";
import { bestHouse, convert, getRates } from "../src/tools";

const row = (origin: string, type: string, buy: number, sell: number, extra: Partial<RateRow> = {}): RateRow => ({ code: "USD", date: "2026-12-28T03:00:00.000Z", type, origin, buy, sell, name: "", ...extra });
const api = {
  getRates: async () => [row("brou", "EBROU", 40.75, 42.15), row("brou", "", 40.25, 42.65), row("itau", "TRANSFERENCIA", 40.5, 42.5), row("bbva", "", 39, 43, { frozen: true })],
  getLocalData: async () => ({ brou: { name: "BROU", departments: ["RIVERA", "TREINTA Y TRES"] }, itau: { name: "Itaú" }, bbva: { name: "BBVA" } }),
} as unknown as CambioApi;

// The model of the site's chat reads only the text of a tool.
describe("the text of the currency tools", () => {
  it("has the price of every house, and tells the app of a bank from its counter", async () => {
    const text = ratesText(await getRates(api, { currency: "USD" }));
    expect(text).toContain("- BROU (eBROU, sólo por la app y con cuenta): compra 40,75 / venta 42,15");
    expect(text).toContain("- BROU: compra 40,25 / venta 42,65");
    expect(text).toContain("- Itaú (por transferencia, sólo con cuenta en el banco): compra 40,50 / venta 42,50");
    expect(text).toMatch(/- BBVA: .*hace días que no cambia/);
    expect(text).toMatch(/Mejor para comprar USD: 42,15, BROU \(eBROU.*sucursales en Rivera, Treinta Y Tres/);
    expect(bestHouseText(await bestHouse(api, { currency: "USD", side: "buy" }))).toMatch(/comprar USD, en pesos por unidad: 42,15, BROU \(eBROU.*En mostrador y sin cuenta: 42,65, BROU — sucursales/);
  });

  it("does not send anybody to a counter Prex does not have, and names the houses at the same price", async () => {
    const same = {
      getRates: async () => [row("prex", "", 41, 41.86), row("oca", "", 40, 42.2), row("federal", "", 40, 42), row("brou", "", 40, 42), row("delta", "", 39, 43)],
      getLocalData: async () => ({ prex: { name: "Prex" }, federal: { name: "Federal", departments: ["CANELONES"] }, brou: { name: "BROU" } }),
    } as unknown as CambioApi;
    const best = await bestHouse(same, { currency: "USD", side: "buy" });
    expect(best).toMatchObject({ origin: "prex", tied: [], counter: { origin: "federal", rate: 42, tied: ["BROU"] } });
    expect(bestHouseText(best)).toBe(
      "Mejor lugar para comprar USD, en pesos por unidad: 41,86, Prex (sólo con su tarjeta o cuenta, sin mostrador). En mostrador y sin cuenta: 42,00, Federal — sucursales en Canelones; al mismo precio: BROU."
    );
    expect(convertText(await convert(same, { amount: 4186, from: "UYU", to: "USD" }))).toBe(
      "4.186,00 UYU = 100,00 USD, con el mejor precio de hoy (UYU->USD).\nComprando USD a 41,86, Prex (sólo con su tarjeta o cuenta, sin mostrador).\nEn mostrador y sin cuenta: 99,67 USD."
    );
    expect(convertText(await convert(same, { amount: 5, from: "USD", to: "USD" }))).toBe("5,00 USD = 5,00 USD.");
    const text = ratesText(await getRates(same, { currency: "USD" }));
    expect(text).toContain("- Prex (sólo con su tarjeta o cuenta, sin mostrador): compra 41,00");
    expect(text).toMatch(/Mejor para vender USD: 41,00, Prex .* En mostrador y sin cuenta: 40,00, Federal/);
  });

  it("says how a price moved, with the points of the series the figures are of", () => {
    const evolution = Array.from({ length: 60 }, (_, i) => [
      { date: `2026-${i < 30 ? 11 : 12}-${String((i % 30) + 1).padStart(2, "0")}T03:00:00.000Z`, type: "", buy: 39 + i / 100, sell: 41 + i / 100 },
      { date: "2026-12-01T03:00:00.000Z", type: "EBROU", buy: 1, sell: 2 },
    ]).flat();
    const text = evolutionText("brou", "usd", 2, { statistics: { type: "", buy: { min: 39, max: 39.59, avg: 39.3, current: 39.59, change: 1.51 }, sell: { min: 41, max: 41.59, avg: 41.3, current: 41.59, change: -1.44 } }, evolution });
    expect(text).toContain("USD en brou, últimos 2 meses (2026-11-01 a 2026-12-30)");
    expect(text).toContain("Venta: hoy 41,59, mínimo 41,00, máximo 41,59, promedio 41,30, variación -1,4 %");
    expect(text).toContain("2026-11-01 39,00 / 41,00");
    expect(text).toContain("2026-12-30 39,59 / 41,59");
    expect(text).not.toContain("1,00 / 2,00");
    expect(evolutionText("nadie", "USD", 6, { error: "x" })).toMatch(/sin datos/);
  });

  it("gives the id of a house and the link of a headline", () => {
    expect(housesText([{ origin: "aeromar", name: "Aeromar", website: "https://a.uy", departments: ["MALDONADO"] }])).toBe("- Aeromar (id: aeromar) — https://a.uy — MALDONADO");
    expect(newsText([{ title: "Baja", link: "https://n.uy/1", source: "El País", pubDate: "Mon, 28 Dec 2026 12:00:00 GMT", snippet: "" }])).toBe("- Baja — El País, 2026-12-28: https://n.uy/1");
    expect(newsText([])).toBe("Sin titulares.");
  });
});
