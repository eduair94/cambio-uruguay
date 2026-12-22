import { describe, expect, it } from "vitest";
import type { EquiparListingRow } from "../../classes/equipar/listings";
import { enrichSolarRow, solarSummaryOf } from "../../classes/solar/build";
import type { SolarListingRow } from "../../classes/solar/types";

const USD = 40;
const row = (over: Partial<EquiparListingRow> & { usd: number }): EquiparListingRow => {
  const { usd, ...rest } = over;
  return {
    listingId: "ml:1",
    category: "solar-panel",
    categoryLabel: "Panel solar",
    variant: "mas-500",
    variantLabel: "Panel de más de 500 W",
    tier: "C",
    room: "solar",
    rank: 2,
    variantRank: 3,
    regime: "commodity",
    condition: "new",
    source: "mercadolibre",
    sellerKey: "ml:9",
    sellerName: "Vendedor",
    channel: "marketplace",
    officialStore: false,
    brand: "",
    brandKey: "",
    title: "Panel Solar 550w Monocristalino",
    url: "https://articulo.mercadolibre.com.uy/MLU-1",
    image: null,
    price: usd,
    currency: "USD",
    priceUyu: usd * USD,
    listPrice: null,
    location: null,
    freeShipping: null,
    suspect: false,
    currencyInferred: false,
    observedAt: "2026-12-21T00:00:00.000Z",
    ...rest,
  } as EquiparListingRow;
};

describe("pisos de precio: un juguete se titula como un sistema", () => {
  it("un panel de verdad entra con su precio por watt", () => {
    expect(enrichSolarRow(row({ usd: 170 }), USD)).toMatchObject({ kind: "panel", watts: 550, priceUsd: 170, unitUsd: 0.31 });
  });

  it("un «kit de 10.000 W» a US$ 180 no entra", () => {
    const kit = { category: "solar-kit", title: "Kit Solar Inversor 10000w 2 Paneles", variant: "bateria" };
    expect(enrichSolarRow(row({ ...kit, usd: 180 }), USD)).toBeNull();
    expect(enrichSolarRow(row({ ...kit, usd: 1_900 }), USD)).toMatchObject({ kind: "kit" });
    // De verdad y caro, pero de 200 W: tampoco es para una casa.
    expect(enrichSolarRow(row({ ...kit, title: "Kit Solar 200 Watt 12 Volt Eficiencia", usd: 938 }), USD)).toBeNull();
  });

  it("un inversor cuya potencia es un deseo tampoco", () => {
    const inverter = { category: "solar-inversor", title: "Inversor 6000w Onda Pura", variant: "sin-dato" };
    expect(enrichSolarRow(row({ ...inverter, usd: 200 }), USD)).toBeNull();
    expect(enrichSolarRow(row({ ...inverter, usd: 700 }), USD)).toMatchObject({ kw: 6, unitUsd: 117 });
  });

  it("sin tamaño declarado no se puede comparar: afuera", () => {
    expect(enrichSolarRow(row({ title: "Panel Solar Monocristalino", usd: 170 }), USD)).toBeNull();
    expect(enrichSolarRow(row({ category: "solar-bateria", title: "Batería Litio Solar", usd: 900 }), USD)).toBeNull();
  });

  it("sin cotización no hay precio en dólares", () => {
    expect(enrichSolarRow(row({ usd: 170 }), 0)).toBeNull();
  });
});

describe("el resumen de precios", () => {
  const panels = (n: number, over: Partial<EquiparListingRow> = {}): SolarListingRow[] =>
    Array.from({ length: n }, (_, at) => enrichSolarRow(row({ listingId: `ml:${at}`, usd: 160 + at * 10, ...over }), USD)!);

  it("con cuatro avisos no publica nada; con cinco, la mediana y cuántos son", () => {
    expect(solarSummaryOf(panels(4))).toEqual([]);
    expect(solarSummaryOf(panels(5))).toMatchObject([{ kind: "panel", variant: "mas-500", medianUsd: 180, n: 5 }]);
  });

  it("los usados y los sospechosos no cuentan", () => {
    expect(solarSummaryOf(panels(5, { condition: "used" }))).toEqual([]);
    expect(solarSummaryOf(panels(5, { suspect: true }))).toEqual([]);
  });
});
