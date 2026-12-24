import { beforeEach, describe, expect, it, vi } from "vitest";

const fetchJson = vi.fn();
vi.mock("../../classes/rentals/net", () => ({ fetchJson: (...args: unknown[]) => fetchJson(...args) }));

import { harvestMercadoLibreCars, toRawCar, type MLCarCard } from "../../classes/autos/sources/mercadolibre";

const context = {
  brandId: "1", brand: "Jetour", modelId: "2", model: "X50", observedAt: "2026-12-23T10:00:00.000Z", maxYear: 2027, condition: "new" as const,
};

function params(id: string, overrides: Record<string, string> = {}): URLSearchParams {
  return new URLSearchParams({
    title: "Jetour X50 1.5 Turbo", primary_attribute: "2026 | 0 km", price: "21990.0", currency_id: "USD", condition: "Nuevo",
    seller_id: "77", picture: "https://http2.mlstatic.com/D_NQ_NP_2X_1-V.webp",
    permalink: `https://auto.mercadolibre.com.uy/MLU-${id.slice(3)}-jetour-x50-_JM`, ...overrides,
  });
}

function card(id: string, overrides: Record<string, string> = {}): MLCarCard {
  const own = params(id, overrides);
  return {
    metadata: { id, category_id: "MLU1744", url_params: `?${own}` },
    pictures: { quantity: 10 },
    components: [
      { type: "price", price: { current_price: { value: Number(own.get("price")), currency: "USD" } } },
      { type: "labels", labels: { labels: [{ text: "{icon_fuel_type} Nafta" }] } },
      { type: "location", location: { text: "{icon_location} Montevideo, Montevideo" } },
    ],
  };
}

/** La tarjeta de la tienda oficial de una marca: sus datos van dentro de la dirección de su página. */
function storeCard(id: string, isPad: string | undefined): MLCarCard {
  const wrapped = `https://www.mercadolibre.com.uy/vpp/MLU-${id.slice(3)}-jetour-x50-_JM?${params(id, { title: "Jetour X50", price: "19990.0" })}`;
  const base = card(id, { price: "19990.0" });
  return {
    ...base,
    metadata: { ...base.metadata, url_params: `?url=${encodeURIComponent(wrapped)}`, ...(isPad === undefined ? {} : { is_pad: isPad }) },
    float_highlight_generic: { highlight: { text: "TIENDA OFICIAL 0 KM" } },
    components: [
      { type: "title", title: { text: "Jetour X50 MT 2026" } },
      { type: "price", price: { current_price: { value: 19990, currency: "USD" }, prefix: { text: "Desde" } } },
      ...base.components!.slice(1),
    ],
  };
}

describe("toRawCar con autos 0 km", () => {
  it("lee un aviso nuevo y le pone cero kilómetros", () => {
    expect(toRawCar(card("MLU1000001"), context)).toMatchObject({
      id: "MLU1000001", title: "Jetour X50 1.5 Turbo", year: 2026, km: 0, price: 21990, currency: "USD", fuel: "nafta", official: false, priceFrom: false,
    });
  });
  it("lee la tarjeta de la tienda oficial, con la versión del texto y el «Desde»", () => {
    expect(toRawCar(storeCard("MLU1000002", "false"), context)).toMatchObject({
      title: "Jetour X50 MT 2026", year: 2026, km: 0, price: 19990, sellerId: "77", official: true, priceFrom: true,
      permalink: "https://auto.mercadolibre.com.uy/MLU-1000002-jetour-x50-_JM",
    });
  });
  it("no toma las tarjetas del carrusel ni los anuncios, que muestran otros modelos", () => {
    expect(toRawCar(storeCard("MLU1000003", undefined), context)).toBeNull();
    expect(toRawCar(storeCard("MLU1000004", "true"), context)).toBeNull();
  });
  it("no publica como 0 km un usado, uno rodado, uno viejo ni uno que no dice su estado", () => {
    expect(toRawCar(card("MLU1000005", { condition: "Usado" }), context)).toBeNull();
    expect(toRawCar(card("MLU1000006", { primary_attribute: "2026 | 4500 km" }), context)).toBeNull();
    expect(toRawCar(card("MLU1000007", { primary_attribute: "2022 | 0 km" }), context)).toBeNull();
    const silent = card("MLU1000008");
    silent.metadata!.url_params = silent.metadata!.url_params!.replace("condition=Nuevo", "x=1");
    expect(toRawCar(silent, context)).toBeNull();
  });
  it("un aviso usado no lleva los campos de los nuevos", () => {
    const used = toRawCar(card("MLU1000009", { condition: "Usado", primary_attribute: "2020 | 60000 km" }), { ...context, condition: undefined });
    expect(used).toMatchObject({ km: 60000 });
    expect(used).not.toHaveProperty("official");
    expect(used).not.toHaveProperty("priceFrom");
  });
});

describe("harvestMercadoLibreCars con condition: new", () => {
  beforeEach(() => { fetchJson.mockReset(); });

  function answer(applied: string) {
    fetchJson.mockImplementation(async (url: string) => {
      const query = new URL(url).searchParams;
      const brand = query.get("BRAND");
      const model = query.get("MODEL");
      const filters = [{ id: "ITEM_CONDITION", values: [{ id: applied }] }];
      if (brand) filters.push({ id: "BRAND", values: [{ id: brand }] });
      if (model) filters.push({ id: "MODEL", values: [{ id: model }] });
      return {
        paging: { total: 1, offset: 0 }, filters,
        available_filters: [
          ...(brand ? [] : [{ id: "BRAND", values: [{ id: "1", name: "Jetour", results: 1 }] }]),
          ...(model ? [] : [{ id: "MODEL", values: [{ id: "2", name: "X50", results: 1 }] }]),
        ],
        components: model ? [{ polycard: card("MLU2000001") }] : [],
      };
    });
  }
  const run = () => harvestMercadoLibreCars({ condition: "new", mode: "full", maxRequests: 10, maxDurationMs: 5_000, concurrency: 1, gapMs: 0, retryWaitMs: 0 } as Parameters<typeof harvestMercadoLibreCars>[0]);

  it("pide los nuevos en todas las lecturas", async () => {
    answer("2230284");
    const harvest = await run();
    expect(harvest.listings.map(listing => listing.id)).toEqual(["MLU2000001"]);
    for (const [url] of fetchJson.mock.calls) expect(new URL(url as string).searchParams.get("ITEM_CONDITION")).toBe("2230284");
  });
  it("no acepta una página a la que Mercado Libre le cambió el filtro a usados", async () => {
    answer("2230581");
    expect((await run()).listings).toEqual([]);
  });
});
