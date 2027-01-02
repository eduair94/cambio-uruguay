import { describe, expect, it } from "vitest";
import { compactCar } from "../src/cars/compact";
import { carDeclaredRisks, carMarketReport, carModelPrices, findCarOpportunities, getCar } from "../src/cars/market";
import { carSearchParams, resolveCarModel, searchUsedCars } from "../src/cars/search";
import { fakeSite } from "./fakeSite";

function car(over: Record<string, unknown> = {}) {
  return {
    key: "ml-MLU1",
    source: "mercadolibre",
    sourceName: "Mercado Libre",
    brand: "Peugeot",
    model: "208",
    marketSlug: "peugeot-208",
    title: "Peugeot 208 1.5 Allure",
    year: 2017,
    km: 112000,
    price: 7900,
    currency: "USD",
    priceUsd: 7900,
    transmission: "manual",
    fuel: "nafta",
    fuelEconomy: { litersPer100Km: 7.2 },
    department: "Salto",
    sellerType: "private",
    permalink: "https://auto.mercadolibre.com.uy/MLU-1",
    risks: [],
    opportunity: { tier: "strict", gap: 0.27, median: 10825, n: 10 },
    ...over,
  };
}

describe("compactCar", () => {
  it("keeps the useful fields and links the site ficha", () => {
    const c = compactCar(car() as never);
    expect(c).toMatchObject({ priceUsd: 7900, seller: "particular", litersPer100Km: 7.2, siteUrl: "https://cambio-uruguay.com/autos-usados-uruguay/ml-MLU1" });
    expect(c.opportunity).toEqual({ gapPct: 27, cohortMedianUsd: 10825, comparables: 10, tier: "strict" });
  });
});

describe("resolveCarModel", () => {
  const site = fakeSite({ "/api/cars": { facets: { models: [{ slug: "chevrolet-onix-plus", name: "Onix Plus", count: 10 }, { slug: "chevrolet-onix", name: "Onix", count: 40 }] } } }).site;

  it("resolves names through the brand facet", async () => {
    expect(await resolveCarModel(site, "Chevrolet", "onix")).toEqual({ brand: "chevrolet", model: "chevrolet-onix" });
    expect(await resolveCarModel(site, "Chevrolet", "Onix Plus")).toEqual({ brand: "chevrolet", model: "chevrolet-onix-plus" });
  });

  it("keeps an already prefixed slug and searches the adverts for a model it does not list", async () => {
    expect(await resolveCarModel(site, "Chevrolet", "chevrolet-prisma")).toEqual({ brand: "chevrolet", model: "chevrolet-prisma" });
    expect(await resolveCarModel(site, "Chevrolet", "Cruze")).toEqual({ brand: "chevrolet", text: "Cruze" });
  });

  it("searches the adverts for a brand the directory files under another one", async () => {
    const { site: empty } = fakeSite({ "/api/cars": { total: 0, items: [], facets: { models: [] } } });
    expect(await resolveCarModel(empty, "JMEV", "EV3")).toEqual({ text: "JMEV EV3" });
    expect(await resolveCarModel(empty, "JMEV")).toEqual({ text: "JMEV" });
    expect(await resolveCarModel(empty, undefined, "Seagull")).toEqual({ text: "Seagull" });
  });
});

describe("searchUsedCars", () => {
  it("maps filters and renders a line per car", async () => {
    expect(carSearchParams({ maxLitersPer100Km: 7, priceMaxUsd: 12000, onlyOpportunities: true, noDeclaredRisk: true, sort: "recent" }, {})).toMatchObject({
      l100Max: 7,
      priceMax: 12000,
      opportunity: true,
      noRisk: true,
      sort: "recent",
    });
    const { site, calls } = fakeSite({ "/api/cars": { total: 1, items: [car()], facets: { brands: [{ slug: "peugeot", name: "Peugeot", count: 5 }] } } });
    const out = await searchUsedCars(site, { priceMaxUsd: 10000, transmission: "manual" });
    expect(calls[0]!.query).toMatchObject({ priceMax: 10000, transmission: "manual" });
    expect(out.text).toContain("US$ 7.900");
    expect(out.text).toContain("27 % bajo su cohorte");
    expect(out.data.siteUrl).toBe("https://cambio-uruguay.com/autos-usados-uruguay?priceMax=10000&transmission=manual&sort=recent");
  });
});

describe("searchUsedCars by condition", () => {
  const answer = { total: 1, items: [car({ condition: "new", km: undefined, priceFrom: true, opportunity: null })], facets: {} };

  it("asks for 0 km cars and links their own page, without the filters a new car cannot have", async () => {
    const { site, calls } = fakeSite({ "/api/cars": answer });
    const out = await searchUsedCars(site, { condition: "new", priceMaxUsd: 17000, kmMax: 60000, sort: "km_asc" });
    expect(calls[0]!.query).toMatchObject({ estado: "0km", priceMax: 17000, sort: "price_asc" });
    expect(calls[0]!.query!.kmMax).toBeUndefined();
    expect(out.text).toContain("0 km");
    expect(out.text).toContain("desde US$ 7.900");
    const url = new URL(out.data.siteUrl as string);
    expect(url.pathname).toBe("/autos-0km-uruguay");
    expect(url.searchParams.get("priceMax")).toBe("17000");
    expect(url.searchParams.has("estado")).toBe(false);
    expect(out.text).toContain(`Ver esta búsqueda en el sitio: ${url.href}`);
  });

  it("finds a model named with another brand", async () => {
    const calls: Array<Record<string, unknown>> = [];
    const site = {
      get: async (_path: string, query: Record<string, unknown> = {}) => {
        calls.push(query);
        return query.brand ? { total: 0, items: [], facets: { models: [{ slug: "geely-gx3", name: "GX3", count: 4 }] } } : answer;
      },
    };
    const out = await searchUsedCars(site as never, { brand: "Geely", model: "Seagull", condition: "all" });
    expect(calls.at(-1)).toMatchObject({ q: "Seagull", estado: "todos" });
    expect(calls.at(-1)!.brand).toBeUndefined();
    expect(out.text).toContain("Con la marca «Geely» no hay «Seagull»");
    expect(out.data.siteUrl).not.toContain("brand=");
  });

  it("does not blame the brand when another filter emptied the search", async () => {
    const site = {
      get: async (_path: string, query: Record<string, unknown> = {}) =>
        query.priceMax ? { total: 0, items: [], facets: {} } : { total: 71, items: [], facets: { models: [{ slug: "chevrolet-onix", name: "Onix", count: 71 }] } },
    };
    const out = await searchUsedCars(site as never, { brand: "Chevrolet", model: "Onix LTZ", priceMaxUsd: 800 });
    expect(out.text).not.toContain("Con la marca");
    expect(out.data.siteUrl).toContain("brand=chevrolet");
  });

  it("reads the key of a model without its brand", async () => {
    const { site } = fakeSite({ "/api/cars": { total: 720, items: [], facets: {} } });
    expect(await resolveCarModel(site, undefined, "volkswagen-gol")).toEqual({ model: "volkswagen-gol" });
    const none = fakeSite({ "/api/cars": { total: 0, items: [], facets: {} } });
    expect(await resolveCarModel(none.site, undefined, "cr-v")).toEqual({ text: "cr-v" });
    // An advert that writes "C4 Cactus" is not found by "c4-cactus".
    const spaced = { get: async (_path: string, { q }: Record<string, unknown> = {}) => ({ total: q === "c4 cactus" ? 114 : 0, items: [], facets: {} }) };
    expect(await resolveCarModel(spaced as never, undefined, "c4-cactus")).toEqual({ text: "c4 cactus" });
  });

  it("says how many are used when the ones shown are all 0 km", async () => {
    const brandNew = car({ key: "ml-1", condition: "new", km: 0 });
    const site = {
      get: async (_path: string, query: Record<string, unknown> = {}) =>
        query.estado ? { total: 13, items: [brandNew], facets: {} } : { total: 2, items: [car({ key: "ml-2" })], facets: {} },
    };
    const out = await searchUsedCars(site as never, { condition: "all", text: "EV3", limit: 1 });
    expect(out.text).toContain("De esos 13, 2 son usados y 11 son 0 km.");
    expect(out.data.notes).toEqual(["De esos 13, 2 son usados y 11 son 0 km."]);
    expect((out.data.items as Array<{ key: string }>).map(({ key }) => key)).toEqual(["ml-1", "ml-2"]);
  });

  it("says the range, the battery and the spare parts of an electric car", async () => {
    const electric = {
      key: "ml-MLU9", title: "Geely Geometry E", year: 2025, priceUsd: 18000, fuel: "electrico",
      ev: { range: { km: 395, basis: "model", cycle: null }, battery: { kwh: 39 }, connectors: ["tipo2", "ccs2"], charge: null },
      parts: { ease: "regular", cost: null },
    };
    const { site } = fakeSite({ "/api/cars": { ...answer, total: 1, items: [electric] } });
    const out = await searchUsedCars(site, { fuel: "electrico", minRangeKm: 300, partsEase: "facil", sort: "range_desc" });
    const params = new URL(out.data.siteUrl as string).searchParams;
    expect([params.get("autonomiaMin"), params.get("rep"), params.get("sort")]).toEqual(["300", "facil", "range_desc"]);
    expect(out.text).toContain("autonomía 395 km (oficial del modelo 0 km, URSEA) · batería 39 kWh");
    expect(out.text).toContain("repuestos: regulares");
    expect((out.data.items as Array<Record<string, unknown>>)[0]).toMatchObject({ rangeKm: 395, batteryKwh: 39, chargePlugs: ["tipo2", "ccs2"], partsEase: "regular" });
  });

  it("never sends a price with decimals: the site would read ten times more", async () => {
    const { site } = fakeSite({ "/api/cars": answer });
    const out = await searchUsedCars(site, { priceMaxUsd: 10000.5, maxLitersPer100Km: 6.5 });
    expect(new URL(out.data.siteUrl as string).searchParams.get("priceMax")).toBe("10000");
    expect(new URL(out.data.siteUrl as string).searchParams.get("l100Max")).toBe("6");
  });

  it("compares used and 0 km in one search", async () => {
    const { site, calls } = fakeSite({ "/api/cars": answer });
    const out = await searchUsedCars(site, { condition: "all", priceMaxUsd: 17000 });
    expect(calls[0]!.query).toMatchObject({ estado: "todos" });
    expect(out.data.siteUrl).toContain("/autos-usados-uruguay?estado=todos");
  });

  it("flags a price that can hardly be the car's", () => {
    expect(compactCar(car({ priceUsd: 5000, reference: { priceUsd: 16000 } }) as never)).toMatchObject({ doubtfulPrice: true });
    expect(compactCar(car({ priceUsd: 15000, reference: { priceUsd: 16000 } }) as never)).not.toHaveProperty("doubtfulPrice");
  });
});

describe("findCarOpportunities", () => {
  it("explains the cohort behind each gap", async () => {
    const { site } = fakeSite({
      "/api/car-opportunities": { total: 1, items: [{ subject: car(), tier: "strict", gap: 0.27, conservativeGap: 0.237, sample: { n: 10, sellers: 10, p25: 10350, median: 10825, p75: 11373 } }] },
    });
    const out = await findCarOpportunities(site, { brand: "Peugeot" });
    expect(out.text).toContain("27 % bajo la mediana US$ 10.825 de 10 autos de 10 vendedores");
    expect(out.text).toContain("conservador 24 %");
  });
});

describe("getCar", () => {
  it("brings what the seller wrote, from Marketplace too, and nothing when there is no text", async () => {
    const ask = async (page: Record<string, unknown>) =>
      getCar(fakeSite({ "/api/cars/ficha/ml-MLU1": { car: car(), similar: [], ...page } }).site, { key: "ml-MLU1" });
    const own = await ask({ description: "Único dueño. Permuto." });
    expect(own.text).toContain("Lo que escribió el vendedor: Único dueño. Permuto.");
    expect((await ask({ description: null, facebook: { description: "Al día" } })).data.description).toBe("Al día");
    const none = await ask({ description: null, facebook: null });
    expect(none.data.description).toBeNull();
    expect(none.text).not.toContain("Lo que escribió");
  });

  it("compares against the cohort and quotes declared risks", async () => {
    const { site } = fakeSite({
      "/api/cars/ficha/ml-MLU1": {
        car: car({ risks: [{ category: "deuda", severity: "alta", quote: "tiene deuda de patente" }] }),
        cohort: { year: 2017, trim: "Allure", n: 11, p25: 9900, median: 10700, p75: 11245, kmMedian: 110470 },
        market: { slug: "peugeot-208" },
        similar: [],
      },
    });
    const out = await getCar(site, { key: "https://cambio-uruguay.com/autos-usados-uruguay/ml-MLU1" });
    expect(out.text).toContain("26 % por debajo");
    expect(out.text).toContain('El vendedor declara deuda: "tiene deuda de patente"');
    expect(out.text).toContain("/autos-usados-uruguay/precios/peugeot-208");
  });
});

describe("un aviso que ya no se ofrece", () => {
  const ask = async (closed: Record<string, unknown>) =>
    getCar(fakeSite({ "/api/cars/ficha/ml-MLU1": { car: car({ closed }), similar: [] } }).site, { key: "ml-MLU1" });

  it("lo dice antes que nada y sólo llama vendido al que figura vendido", async () => {
    const sold = await ask({ state: "sold", since: "2026-12-20T15:00:00Z", days: 12, exact: true });
    expect(sold.text.split("\n")[0]).toBe(
      "YA NO SE OFRECE: el aviso figura como vendido (2026-12-20). Estuvo publicado 12 días. Lo que sigue es lo último que decía; no lo recomiendes como disponible."
    );
    expect(sold.data.closed).toEqual({ state: "sold", sold: true, since: "2026-12-20", days: 12, daysExact: true });
    const gone = await ask({ state: "unlisted", since: "2026-12-20", days: 1, exact: false });
    expect(gone.text).toContain("no se sabe por qué (2026-12-20). Estuvo publicado 1 día o más.");
    expect(gone.text).not.toMatch(/vendido/);
    expect(gone.data.closed).toMatchObject({ sold: false });
  });
});

describe("carModelPrices", () => {
  it("filters the model market by year", async () => {
    const { site, calls } = fakeSite({
      "/api/cars/market/peugeot-208": {
        market: { brand: "Peugeot", model: "208", listings: 478, years: [{ year: 2017, n: 11, p25: 9900, median: 10700, p75: 11245 }, { year: 2018, n: 5, median: 11500 }], rows: [], guide: [] },
        listings: [car()],
      },
      "/api/cars": { total: 11, items: [car({ key: "b", priceUsd: 6000, year: 2017 }), car({ year: 2017 })] },
    });
    const out = await carModelPrices(site, { brand: "Peugeot", model: "peugeot-208", year: 2017 });
    expect(calls[0]!.path).toBe("/api/cars/market/peugeot-208");
    expect(calls[1]).toMatchObject({ path: "/api/cars", query: { model: "peugeot-208", yearMin: 2017, yearMax: 2017, sort: "price_asc" } });
    expect(out.text).toContain("2017 US$ 10.700");
    expect(out.text).not.toContain("2018 US$");
    expect((out.data.cheapest as Array<{ key: string }>)[0]!.key).toBe("b");
  });
});

describe("carDeclaredRisks", () => {
  it("lists categories and quotes", async () => {
    const { site } = fakeSite({
      "/api/car-risks": {
        stats: { declared: 513 },
        categories: [{ category: "deuda", adverts: 189, measured: 17, medianGap: 0.2 }],
        items: [{ subject: car(), risks: [{ category: "deuda", quote: "debe patente" }], severity: "alta", gap: 0.358, median: 10900 }],
      },
    });
    const out = await carDeclaredRisks(site, { category: "deuda" });
    expect(out.text).toContain("deuda 189");
    expect(out.text).toContain('deuda: "debe patente"');
    expect(out.text).toContain("pide 36 % menos");
  });
});

describe("carMarketReport", () => {
  const report = {
    data: {
      budgets: [
        { maxUsd: 6000, adverts: 630, models: [{ brand: "Chevrolet", model: "Corsa", medianUsd: 5800, medianYear: 2007, medianKm: 200000 }] },
        { maxUsd: 10000, adverts: 2747, models: [{ brand: "Renault", model: "Kwid", medianUsd: 9390, medianYear: 2020, medianKm: 86000 }] },
      ],
      depreciation: [{ brand: "Chevrolet", model: "Prisma", annualDrop: 0.026, points: [{ year: 2019, adverts: 21, medianUsd: 11800 }] }],
    },
  };

  it("picks the smallest budget band that covers the budget", async () => {
    const { site } = fakeSite({ "/api/car-report": report });
    const out = await carMarketReport(site, { budgetUsd: 8000 });
    expect(out.text).toContain("Hasta US$ 10.000");
    expect(out.text).toContain("Renault Kwid");
    expect(out.text).not.toContain("Corsa");
  });

  it("finds a model depreciation row", async () => {
    const { site } = fakeSite({ "/api/car-report": report });
    const out = await carMarketReport(site, { section: "depreciation", model: "prisma" });
    expect(out.text).toContain("Chevrolet Prisma: pierde ~3 % por año");
  });
});
