import { describe, expect, it } from "vitest";
import { itemOfPath, seedDays } from "../../classes/directoryviews/analytics";
import { buildSnapshot, dayBefore, scaleOf, SEGMENT_MIN, TOP_LIMIT, viewDay } from "../../classes/directoryviews/build";
import { looksThin, seedDue } from "../../classes/directoryviews/run";
import { closedItemOf, itemOf, markedItemOf, priceStep, VIEW_SOURCES } from "../../classes/directoryviews/sources";
import { closedRubroOf, MODEL_PREFIX, VIEW_DIRECTORIES, type CatalogItem, type ClosedItem, type ViewDay } from "../../classes/directoryviews/types";

const NOW = new Date("2026-12-26T15:00:00Z");
const TODAY = "2026-12-26";
const item = (id: string, dims: CatalogItem["dims"] = {}): CatalogItem => ({ id, title: `Auto ${id}`, image: null, price: 9_000, currency: "USD", facts: [], url: null, dims });
const seen = (id: string, day: string, visits: number, exits = 0): ViewDay => ({ directory: "autos", item: id, day, visits, exits });

describe("rankings", () => {
  it("counts a day by the clock of Montevideo", () => {
    expect(viewDay(new Date("2026-12-27T02:59:00Z"))).toBe(TODAY);
    expect(viewDay(new Date("2026-12-27T03:00:00Z"))).toBe("2026-12-27");
    expect(dayBefore("2027-01-01", 1)).toBe("2026-12-31");
  });

  it("adds up each window with today in it, and ranks nothing it cannot name", () => {
    const days = [seen("a", TODAY, 2, 1), seen("a", dayBefore(TODAY, 6), 3), seen("a", dayBefore(TODAY, 7), 10), seen("gone", TODAY, 99), seen("b", TODAY, 6)];
    const { periods, rows, listed } = buildSnapshot("autos", days, [item("a"), item("b"), item("c")], NOW, null);
    const [week, month] = periods;
    expect(week!.top.map(row => [row.id, row.visits])).toEqual([["b", 6], ["a", 5]]);
    expect(month!.top.map(row => [row.id, row.visits])).toEqual([["a", 15], ["b", 6]]);
    // What is gone was looked at all the same: it counts in the totals, never in the list.
    expect([week!.visits, week!.items, week!.exits]).toEqual([110, 3, 1]);
    expect(rows.map(row => row.id).sort()).toEqual(["a", "b"]);
    expect(rows[0]).not.toHaveProperty("dims");
    expect(listed).toBe(3);
  });

  it("keeps in its place what sold, marked, and counts it nowhere as offer", () => {
    const sold: ClosedItem = { ...item("sold", { marca: ["fiat", "Fiat"] }), closed: { state: "sold", since: "2026-12-24", days: 12, listedExact: true } };
    const back: ClosedItem = { ...item("a"), closed: sold.closed };
    const days = [seen("a", TODAY, 5), seen("sold", TODAY, 9), seen("b", TODAY, 2)];
    const { periods, rows, listed, scale } = buildSnapshot("autos", days, [item("a"), item("b")], NOW, null, [sold, back]);
    expect(periods[0]!.top.map(row => row.id)).toEqual(["sold", "a", "b"]);
    expect(rows.find(row => row.id === "sold")).toMatchObject({ price: 9_000, closed: { state: "sold", since: "2026-12-24" } });
    // One that came back is on offer, whatever its copy still says.
    expect(rows.find(row => row.id === "a")).not.toHaveProperty("closed");
    expect(listed).toBe(2);
    expect(periods[0]!.segments).toEqual([]);
    // Its place counts for the rank of the others: the same list, the same positions.
    expect(scale).toEqual([[9, 1], [5, 1], [2, 1]]);
  });

  it("compares two windows only when the site counted both of them whole", () => {
    const days = [seen("a", TODAY, 5), seen("a", dayBefore(TODAY, 8), 2)];
    const before = (ownSince: string) => buildSnapshot("autos", days, [item("a")], NOW, ownSince).periods.map(period => period.top[0]!.before);
    // The day the counter began is a partial one.
    expect(before(dayBefore(TODAY, 13))).toEqual([null, null, null]);
    expect(before(dayBefore(TODAY, 14))).toEqual([2, null, null]);
    expect(before(dayBefore(TODAY, 60))).toEqual([2, 0, null]);
  });

  it("tells a trait only with enough visits and adverts, and never one row alone", () => {
    const many = (brand: string, count: number, visits: number) => Array.from({ length: count }, (_, index) => ({ item: item(`${brand}${index}`, { marca: [brand, brand] }), day: seen(`${brand}${index}`, TODAY, visits) }));
    const segments = (groups: ReturnType<typeof many>) => buildSnapshot("autos", groups.map(group => group.day), groups.map(group => group.item), NOW, null).periods[0]!.segments;
    const two = segments([...many("fiat", 4, 5), ...many("byd", 12, 5), ...many("seat", SEGMENT_MIN.items - 1, 50)]);
    expect(two[0]!.rows.map(row => row.value)).toEqual(["byd", "fiat"]);
    // Out of every brand, also the one that is not shown.
    expect(two[0]!.rows[1]).toMatchObject({ visits: 20, listed: 4, visitsPct: 11.1, listedPct: 22.2 });
    expect(segments(many("fiat", 4, 5))).toEqual([]);
  });

  it("fills the days without visits and starts at the first one with a figure", () => {
    const { daily, since } = buildSnapshot("autos", [seen("a", dayBefore(TODAY, 3), 4)], [item("a")], NOW, null);
    expect(since).toBe(dayBefore(TODAY, 3));
    expect(daily.map(day => day.visits)).toEqual([4, 0, 0, 0]);
  });

  it("keeps the list and the scale short", () => {
    const items = Array.from({ length: TOP_LIMIT + 20 }, (_, index) => item(`x${index}`));
    const { periods, scale } = buildSnapshot("autos", items.map(({ id }, index) => seen(id, TODAY, index < 5 ? 9 : 1)), items, NOW, null);
    expect(periods[0]!.top).toHaveLength(TOP_LIMIT);
    expect(scale).toEqual([[9, 5], [1, TOP_LIMIT + 15]]);
    expect(scaleOf([0, 2, 2, 7])).toEqual([[7, 1], [2, 2]]);
  });
});

describe("the picture of an app", () => {
  const read = (row: Record<string, unknown>) => VIEW_SOURCES.apps[0]!.read({ slug: "recolecta", name: "Recolecta", ...row })!.image;
  it("is the cover of a game, or our own capture of its site", () => {
    const shots = [{ kind: "mobile", hash: "aa" }, { kind: "desktop", hash: "bb" }];
    expect(read({ shots })).toBe("https://cambio-uruguay.com/api/apps-hechas/shot/recolecta/desktop-bb.webp");
    expect(read({ shots, steamInfo: { coverUrl: "https://cdn.steam/header.jpg" } })).toBe("https://cdn.steam/header.jpg");
    expect(read({ shots: [], steamInfo: null })).toBeNull();
  });
});

describe("the days before the counter", () => {
  it("knows the page of an item in any language, and not the other pages of its directory", () => {
    expect(itemOfPath("/autos-usados-uruguay/ml-MLU123456?x=1")).toEqual({ directory: "autos", item: "ml-MLU123456" });
    expect(itemOfPath("/pt/alquileres/abc-12/")).toEqual({ directory: "alquileres", item: "abc-12" });
    expect(itemOfPath("/zh-Hans/celulares-uruguay/apple-iphone-15-128")).toEqual({ directory: "celulares", item: "apple-iphone-15-128" });
    expect(itemOfPath("/monopatines-electricos-uruguay/ninebot-f3")).toEqual({ directory: "monopatines", item: `${MODEL_PREFIX}ninebot-f3` });
    for (const path of ["/autos-usados-uruguay", "/autos-usados-uruguay/en-salto", "/autos-usados-uruguay/hasta-5000-dolares", "/autos-usados-uruguay/mas-vistos", "/autos-usados-uruguay/vendidos", "/autos-usados-uruguay/precios/fiat-uno", "/venta-viviendas-uruguay/vendidas", "/%E0%A4%A"])
      expect(itemOfPath(path), path).toBeNull();
  });

  it("adds the languages of a page, leaves out our own days and what is not an item", () => {
    const rows = [
      { date: "20261201", pagePath: "/celulares-uruguay/a", activeUsers: "2" },
      { date: "20261201", pagePath: "/en/celulares-uruguay/a", activeUsers: "1" },
      { date: "20261226", pagePath: "/celulares-uruguay/a", activeUsers: "5" },
      { date: "20261201", pagePath: "/celulares-uruguay/mas-vistos", activeUsers: "5" },
    ];
    expect(seedDays(rows as never, TODAY, new Map([["celulares", new Set(["a"])]]))).toEqual([{ directory: "celulares", item: "a", day: "2026-12-01", visits: 3, src: "ga4" }]);
  });

  it("reads Analytics once a day and only until its days settle", () => {
    const at = (iso: string) => new Date(iso);
    expect(seedDue({}, NOW)).toBe(true);
    expect(seedDue({ ownSince: TODAY, seededAt: "2026-12-26T14:00:00Z" }, NOW)).toBe(false);
    expect(seedDue({ ownSince: TODAY, seededAt: "2026-12-26T14:00:00Z" }, at("2026-12-27T14:00:00Z"))).toBe(true);
    expect(seedDue({ ownSince: TODAY, seededAt: "2026-12-26T14:00:00Z" }, at("2026-12-31T14:00:00Z"))).toBe(false);
  });
});

describe("the catalogs", () => {
  it("reads every directory", () => {
    expect(Object.keys(VIEW_SOURCES).sort()).toEqual([...VIEW_DIRECTORIES].sort());
  });

  it("puts a price in its step", () => {
    const steps = [5_000, 10_000];
    expect([null, 0.5, 5_000, 9_999, 10_000, 80_000].map(price => priceStep(price, steps)?.[0] ?? null)).toEqual([null, "0-5000", "5000-10000", "5000-10000", "10000-", "10000-"]);
  });

  it("names an advert without a phone number, and drops what cannot be named", () => {
    const [cars] = VIEW_SOURCES.autos;
    const row = { key: "ml-1", title: "Fiat Uno 099123456", year: 2015, km: 120_000, price: 7_500, currency: "USD", priceUsd: 7_500, picture: "http://x/1.jpg", brand: "Fiat", brandSlug: "fiat" };
    const read = itemOf(cars!, row)!;
    expect(read.title).not.toMatch(/099/);
    expect(read).toMatchObject({ id: "ml-1", image: null, facts: ["2015", "120.000 km"], dims: { marca: ["fiat", "Fiat"], precio: ["5000-10000"] } });
    expect(read.dims).not.toHaveProperty("modelo");
    expect(itemOf(cars!, { ...row, title: "" })).toBeNull();
    expect(itemOf(VIEW_SOURCES.monopatines[1]!, { name: "Sin dirección" })).toBeNull();
    expect(itemOf(cars!, { ...row, price: 0 })).toMatchObject({ price: null, currency: null });
  });

  it("reads a closed copy like the row it was, and only one that says what became of it", () => {
    const [computers] = VIEW_SOURCES.computadoras;
    const row = { slug: "fb-1", title: "Notebook Lenovo", price: 200, currency: "USD", image: "https://x/1.jpg", url: "https://www.facebook.com/marketplace/item/1/", kind: "notebook" };
    const closed = { state: "sold", certain: 2, since: "2026-12-24T10:00:00.000Z", listedSince: "2026-12-12", listedExact: true, days: 12 };
    expect(closedItemOf(computers!, { ...row, closed })).toMatchObject({ id: "fb-1", price: 200, url: row.url, closed: { state: "sold", since: closed.since, days: 12, listedExact: true } });
    expect(closedItemOf(computers!, { ...row, closed: { ...closed, state: "removed" } })).toMatchObject({ image: null, url: null, closed: { state: "removed" } });
    expect(closedItemOf(computers!, row)).toBeNull();
    expect(closedItemOf(computers!, { slug: "fb-1", unbuilt: true, closed })).toBeNull();
  });

  it("reads an advert just marked, before its copy exists, and never one still on offer", () => {
    const [mowers] = VIEW_SOURCES.cortadoras;
    const row = { listingId: "fb:1", title: "Tractor cortacésped", price: 1_900, currency: "USD", image: "https://x/1.jpg", url: "https://www.facebook.com/marketplace/item/1/" };
    const since = "2026-12-29T14:05:00.000Z";
    expect(markedItemOf(mowers!, { ...row, unavailable: { state: "sold", since } })).toMatchObject({ id: "fb:1", url: row.url, closed: { state: "sold", since, days: null, listedExact: false } });
    expect(markedItemOf(mowers!, { ...row, unavailable: { state: "removed", since } })).toMatchObject({ image: null, url: null });
    expect(markedItemOf(mowers!, { ...row, unavailable: { state: "sold", since: null } })).toBeNull();
    expect(markedItemOf(mowers!, row)).toBeNull();
  });

  it("knows whose copies are each directory's", () => {
    expect(VIEW_DIRECTORIES.filter(directory => closedRubroOf(directory))).toEqual(["autos", "motos", "alquileres", "viviendas", "computadoras", "equipar", "monopatines", "bicicletas", "cortadoras", "repuestos"]);
    expect(closedRubroOf("bicicletas")).toBe("movilidad");
  });

  it("says what a land is, how big and what all of it asks, also when the advert prices a hectare", () => {
    const [land] = VIEW_SOURCES.terrenos;
    const row = {
      key: "infocasas-1", title: "Lote en La Barra", kind: "terreno", area: { m2: 1_250 }, department: "Maldonado", place: "La Barra", zone: "maldonado/la-barra",
      price: { usd: 90_000, amount: 90_000, currency: "USD", basis: "total", from: false }, image: null, url: "https://www.infocasas.com.uy/x/1",
    };
    expect(itemOf(land!, row)).toMatchObject({
      price: 90_000, currency: "USD", facts: ["Terreno", "1.250 m²", "La Barra, Maldonado"],
      dims: { tipo: ["terreno"], zona: ["maldonado/la-barra", "La Barra"], precio: ["80000-150000"] },
    });
    const field = itemOf(land!, { ...row, kind: "campo", area: { m2: 1_234_000 }, place: "Rocha", department: "Rocha", zone: null, price: { usd: 740_400, amount: 6_000, currency: "USD", basis: "per_hectare", from: false } })!;
    expect(field).toMatchObject({ price: 740_400, facts: ["Campo", "123,4 ha", "Rocha"], dims: { precio: ["700000-"] } });
    expect(field.dims).not.toHaveProperty("zona");
  });

  it("does not trust a catalog that lost half of it, until it says the same for three days", () => {
    const stored = { listed: 1_000, generatedAt: "2026-12-26T14:00:00Z" };
    expect(looksThin(400, stored, NOW)).toBe(true);
    expect(looksThin(600, stored, NOW)).toBe(false);
    expect(looksThin(400, stored, new Date("2026-12-30T15:00:00Z"))).toBe(false);
    expect(looksThin(0, { ...stored, listed: 20 }, NOW)).toBe(false);
    expect(looksThin(0, null, NOW)).toBe(false);
  });
});
