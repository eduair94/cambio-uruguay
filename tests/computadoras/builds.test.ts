// El armado automático: sólo piezas compatibles, dentro del presupuesto y con ofertas creíbles.
import { describe, expect, it } from "vitest";
import { buildPartsAnalysis, trendOf } from "../../classes/computadoras/analysis";
import { BUILD_BUDGETS, BUILD_MODES, BUILD_USES, buildGrid } from "../../classes/computadoras/builds";
import { isCredible, withPricing } from "../../classes/computadoras/offerPricing";
import { readOffers, type OfferInput } from "../../classes/computadoras/offers";
import type { ComputerCatalogRow, PartOffer, PartRow, PcBuild } from "../../classes/computadoras/types";
import { tableOf } from "./partTable";

let serial = 0;
const offer = (title: string, priceUsd: number, over: Partial<OfferInput> = {}): PartOffer =>
  readOffers([{ id: `store:thot:${serial++}`, source: "store", sellerId: "store:thot", sellerName: "Thot", title, url: "https://thotcomputacion.com.uy/p", image: null, price: priceUsd, currency: "USD", condition: "new", category: null, day: "2026-12-23", ...over }], 42).offers[0]!;

const MARKET: PartOffer[] = [
  offer("Procesador AMD Ryzen 5 5600G AM4", 180),
  offer("Procesador AMD Ryzen 5 5600 AM4", 150),
  offer("Procesador AMD Ryzen 7 7700 AM5", 330),
  offer("Procesador Intel Core i5-12400F", 160),
  offer("Motherboard Gigabyte A520M K V2", 77),
  offer("Motherboard MSI B450M Pro VDH", 60),
  offer("Motherboard Asrock B760M PG Sonic LGA 1700", 90),
  offer("Motherboard Gigabyte B650M K AM5", 150),
  offer("Placa de video MSI RTX 4060 8GB", 420),
  offer("Placa de video Palit RTX 5070 12GB", 900),
  offer("Memoria RAM Kingston 16GB DDR4 3200", 200),
  offer("Memoria RAM Kingston 16GB DDR5 5600", 420),
  offer("Memoria RAM notebook SODIMM 16GB DDR4", 20),
  offer("SSD NVMe Kingston NV3 1TB", 150),
  offer("SSD NVMe Kingston NV3 500GB", 90),
  offer("Fuente genérica 500W", 25),
  offer("Fuente Corsair CX650 650W 80 Plus Bronze", 80),
  offer("Fuente Gigabyte 750W 80 Plus Gold", 110),
  offer("Gabinete Marvo CA-123", 42),
  offer("Cooler para CPU Deepcool AG400", 32),
  offer("Water Cooler Deepcool LE520 240mm", 65),
];

const byId = (offers: readonly PartOffer[]) => new Map(offers.map((entry) => [entry.id, entry]));
const buildAt = (grid: ReturnType<typeof buildGrid>, use: (typeof BUILD_USES)[number], mode: (typeof BUILD_MODES)[number], budget: number): PcBuild | null => grid.builds[grid.grid[use][mode][BUILD_BUDGETS.indexOf(budget)]!] ?? null;

describe("buildGrid", () => {
  const grid = buildGrid(MARKET, tableOf(MARKET), "2026-12-23T18:00:00Z");
  const offers = byId(MARKET);

  it("todo armado entra en su presupuesto, suma lo que dicen sus piezas y es compatible", () => {
    let checked = 0;
    for (const use of BUILD_USES) for (const mode of BUILD_MODES) for (const [index, budget] of BUILD_BUDGETS.entries()) {
      const build = grid.builds[grid.grid[use][mode][index]!];
      if (!build) continue;
      checked++;
      const part = (role: string) => offers.get(build.parts.find((entry) => entry.role === role)?.offer ?? "");
      expect(build.totalUsd).toBeLessThanOrEqual(budget);
      expect(build.totalUsd).toBe(build.parts.reduce((sum, entry) => sum + entry.priceUsd, 0));
      expect(part("cpu")!.facts.chipsets).toContain(part("motherboard")!.facts.chipset);
      expect(part("ram")!.facts.ramType).toBe(part("motherboard")!.facts.ramType);
      expect(part("ram")!.facts.sodimm).toBe(false);
      if (part("cpu")!.facts.coolerIncluded) expect(part("cooler")).toBeUndefined();
      else expect(part("cooler")!.facts.coolerLevel).toBeGreaterThanOrEqual(part("cpu")!.facts.coolerLevel!);
      if (part("gpu")) {
        expect(part("psu")!.facts.watts).toBeGreaterThanOrEqual(part("gpu")!.facts.needsWatts!);
        expect(part("psu")!.facts.certified).toBe(true);
      } else expect(part("cpu")!.facts.graphics).not.toBeNull();
    }
    expect(checked).toBeGreaterThan(100);
  });

  it("no usa una mother que pide BIOS ni una 1700 que no dice su memoria", () => {
    const used = new Set(grid.builds.flatMap((build) => build.parts.map((part) => offers.get(part.offer)!.title)));
    expect(used).not.toContain("Motherboard MSI B450M Pro VDH");
    expect(used).not.toContain("Motherboard Asrock B760M PG Sonic LGA 1700");
  });

  it("con más presupuesto nunca rinde menos, y para oficina deja de gastar", () => {
    const scores = BUILD_BUDGETS.map((budget) => buildAt(grid, "juegos", "nuevo", budget)?.gpuScore ?? 0);
    expect([...scores].sort((a, b) => a - b)).toEqual(scores);
    expect(buildAt(grid, "oficina", "nuevo", 5000)!.totalUsd).toBeLessThan(900);
  });

  it("un procesador que se vende sin cooler suma uno que alcance; si no hay, no se arma con él", () => {
    const top = offer("Procesador Intel Core i7-14700K", 300);
    const board = offer("Motherboard Gigabyte B760M DS3H DDR4", 110);
    const withTop = [...MARKET.filter((entry) => entry.role !== "cpu"), top, board];
    const build = buildAt(buildGrid(withTop, tableOf(withTop), ""), "trabajo", "nuevo", 2000)!;
    expect(build.parts.find((part) => part.role === "cooler")!.priceUsd).toBe(65);
    const small = withTop.filter((entry) => entry.facts.coolerLevel !== 3 || entry.role !== "cooler");
    expect(buildAt(buildGrid(small, tableOf(small), ""), "trabajo", "nuevo", 2000)).toBeNull();
  });

  it("si no alcanza para todas las piezas no hay armado, en vez de uno incompleto", () => {
    expect(buildAt(grid, "juegos", "nuevo", 300)).toBeNull();
  });

  it("«nuevo y usado» elige la placa usada, pero la fuente y el disco siguen nuevos", () => {
    const used = [offer("Placa de video RTX 4060 8GB", 260, { condition: "used" }), offer("SSD NVMe 1TB", 40, { condition: "used" }), offer("Fuente 750W 80 plus gold", 20, { condition: "used" })];
    const market = [...MARKET, ...used];
    const mixed = buildAt(buildGrid(market, tableOf(market), ""), "juegos", "mixto", 1000)!;
    const condition = (role: string) => mixed.parts.find((part) => part.role === role)!.condition;
    expect(condition("gpu")).toBe("used");
    expect(condition("psu")).toBe("new");
    expect(condition("storage")).toBe("new");
    expect(mixed.totalUsd).toBeLessThanOrEqual(1000);
  });
});

describe("isCredible", () => {
  const table = tableOf([offer("Placa de video RTX 4060 8GB", 420), offer("Placa de video RTX 4060 8GB", 260, { condition: "used" })]);
  const used = (priceUsd: number, over: Partial<PartOffer> = {}) => ({ ...offer("Placa de video RTX 4060 8GB", priceUsd, { condition: "used" }), ...over });
  it("un precio demasiado bueno, una moneda deducida o una pieza sin mediana no se eligen solos", () => {
    expect(isCredible(used(240), table)).toBe(true);
    expect(isCredible(used(90), table)).toBe(false);
    expect(isCredible(used(240, { currencyInferred: true }), table)).toBe(false);
    expect(isCredible(offer("Placa de video RTX 4060 8GB", 200), table)).toBe(false);
    expect(isCredible(offer("Placa de video RTX 5070 12GB", 900), table)).toBe(false);
  });
});

describe("withPricing", () => {
  it("dice cuánto menos pide que la mediana, sólo si el precio es creíble y la pieza comparable", () => {
    const table = tableOf([offer("Placa de video RTX 4060 8GB", 400), offer("Gabinete Marvo CA-123", 42)]);
    expect(withPricing(offer("Placa de video RTX 4060 8GB", 340), table)).toMatchObject({ credible: true, medianUsd: 400, belowPct: 15 });
    expect(withPricing(offer("Placa de video RTX 4060 8GB", 100), table)).toMatchObject({ credible: false, belowPct: null });
    expect(withPricing(offer("Gabinete Marvo CA-123", 30), table)).toMatchObject({ credible: true, medianUsd: null, belowPct: null });
  });
});

describe("el análisis", () => {
  const row = (slug: string, role: PartRow["role"], fresh: number | null, used: number | null, history: PartRow["history"] = []): PartRow => ({
    slug, role, label: slug, facts: {}, inCatalog: 0, updatedAt: "", history,
    new: fresh ? { medianUsd: fresh, p25Usd: fresh, minUsd: fresh, n: 6, sellers: 3, cheapest: null } : null,
    used: used ? { medianUsd: used, p25Usd: used, minUsd: used, n: 6 } : null,
  });
  const offers = [offer("Placa de video GTX 1050 Ti 4GB", 773), offer("Placa de video RTX 4060 8GB", 420)];

  it("una placa vieja con precio de stock viejo no muestra un ahorro inventado", () => {
    const analysis = buildPartsAnalysis({ parts: [row("gpu:gtx-1050-ti", "gpu", 773, 90), row("gpu:rtx-4060", "gpu", 420, 260)], offers, rows: [], grid: buildGrid([], new Map(), ""), now: new Date("2026-12-23T18:00:00Z") });
    expect(analysis.gpus.find((entry) => entry.slug === "gpu:gtx-1050-ti")!.outpriced).toBe(true);
    expect(analysis.savings.map((entry) => [entry.slug, entry.savingPct])).toEqual([["gpu:rtx-4060", 38]]);
  });

  it("la tendencia compara cada pieza consigo misma y pide dos semanas", () => {
    const history = (from: number, to: number, days: number) => Array.from({ length: days }, (_, index) => ({ day: new Date(Date.UTC(2026, 10, 24 + index)).toISOString().slice(0, 10), newUsd: Math.round(from + ((to - from) * index) / (days - 1)), usedUsd: null }));
    const rows = (days: number) => [100, 200, 300, 400].map((price, index) => row(`ram:ddr4:${index}`, "ram", price, null, history(price, price * 1.2, days)));
    expect(trendOf(rows(8), "2026-12-01")).toBeNull();
    const trend = trendOf(rows(25), "2026-12-18")!;
    expect(trend.roles[0]).toMatchObject({ role: "ram", state: "new", n: 4 });
    expect(trend.roles[0]!.pct).toBeGreaterThanOrEqual(17);
    expect(trend.roles[0]!.points.at(-1)!.index).toBeGreaterThan(117);
  });

  it("compara contra PCs usadas armadas sólo con ocho o más", () => {
    const pc = (priceUsd: number, score: number): ComputerCatalogRow => ({ kind: "desktop", priceUsd, performance: { score, approx: false }, gpuDedicated: true, faults: [], currencyInferred: false, includes: { monitor: false } }) as unknown as ComputerCatalogRow;
    const grid = buildGrid([], new Map(), "");
    const armed = (count: number) => buildPartsAnalysis({ parts: [], offers: [], rows: Array.from({ length: count }, (_, index) => pc(700 + index, 40 + index)), grid, now: new Date() }).budgets.find((entry) => entry.budgetUsd === 800)!.armed;
    expect(armed(7)).toBeNull();
    expect(armed(9)).toMatchObject({ n: 9, medianScore: 44 });
  });
});
