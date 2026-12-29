import { describe, expect, it } from "vitest";
import { draftLandCatalog, finishLandCatalog, pointsToAsk, type LandCatalogInput } from "../../classes/terrenos/catalog";
import { growthOf } from "../../classes/terrenos/growth";
import { soilKey } from "../../classes/terrenos/soil";
import type { LandReading, LandRow, LandSoil } from "../../classes/terrenos/types";
import { LAND_POLICY } from "../../classes/terrenos/verdict";
import { NOW, reading, stored } from "./factory";

type Market = NonNullable<LandCatalogInput["market"]>;
const HOUSES: Market = { homesIn: (_department, place) => place !== "Ocean Park" ? null : {
  sale: { medianUsd: 210_000, medianBuiltM2: 80, n: 14 }, annual: { rentUsd: 800, q25Usd: 700, q75Usd: 950, n: 9, summerMarket: true },
  season: { januaryUsd: 6_000, q25Usd: 5_000, q75Usd: 7_500, n: 12 },
} };
/** Twelve lots of 600–720 m² around US$ 100 per m², each of another agency. */
const around = (over: Partial<LandReading> = {}) => Array.from({ length: 12 }, (_, index) =>
  reading({ declared: 600 + index * 10, amount: Math.round((600 + index * 10) * (94 + index)), title: `Terreno de ${600 + index * 10} m2`, ...over }));
const build = (listings: LandReading[], soils = new Map<string, LandSoil>(), market: Market | null = null) =>
  finishLandCatalog(draftLandCatalog({ stored: listings.map(item => stored(item)), market, now: NOW, usdUyu: 40 }), soils);
const find = (rows: readonly LandRow[], id: string) => rows.find(row => row.key === id.replace(":", "-"))!;
const cheap = (over: Partial<LandReading> = {}) => reading({ id: "infocasas:1", declared: 640, amount: 42_000, title: "Terreno de 640 m2", ...over });

describe("comparison with similar land", () => {
  it("gives the median of other sellers' lots at this lot's size", () => {
    const { compare, opportunity } = find(build([...around(), cheap()]).rows, "infocasas:1");
    expect(compare).toMatchObject({ n: 12, sellers: 12, places: ["Ocean Park"] });
    expect(compare!.gapPct).toBeGreaterThan(30);
    expect(opportunity).toEqual({ level: "solid", reasons: ["price", "growth"] });
  });
  it("says nothing with few sellers: one agency is one opinion", () => {
    expect(find(build([...around({ sellerName: "Una sola", sellerKey: "x" }), cheap()]).rows, "infocasas:1").compare).toBeNull();
  });
  it("a plot three agencies offer is one asking price", () => {
    const same = Array.from({ length: 9 }, () => reading({ declared: 600, amount: 60_000, title: "Terreno de 600 m2" }));
    expect(find(build([...same, cheap()]).rows, "infocasas:1").compare).toBeNull();
  });
  it("lots with a house, with possession rights or with a \"from\" price are nobody's reference", () => {
    const odd = [reading({ declared: 600, amount: 400_000, title: "Terreno de 600 m2 con casa de 90 m2" }), reading({ declared: 600, amount: 9_000, title: "Terreno de 600 m2", description: "derechos posesorios" })];
    const keys = find(build([...around(), ...odd, cheap()]).rows, "infocasas:1").compare!.keys;
    expect(keys).not.toContain(odd[0]!.id.replace(":", "-"));
    expect(keys).not.toContain(odd[1]!.id.replace(":", "-"));
  });
});

describe("what is never an opportunity", () => {
  const verdict = (over: Partial<LandReading>, soils?: Map<string, LandSoil>) => find(build([...around(), cheap(over)], soils).rows, "infocasas:1").opportunity;
  const geo = { lat: -34.88, lng: -55.05 };
  const map = (soil: Partial<LandSoil>) => new Map([[soilKey(geo), { category: "urbano", instrument: "", flood: null, readAt: NOW, ...soil } as LandSoil]]);
  it.each([
    ["possession rights", { description: "Se venden derechos posesorios" }], ["a building on it", { description: "con casa a demoler" }],
    ["a \"from\" price", { title: "Lotes de 640 m2", description: "Lotes desde USD 42.000" }], ["a surface the text contradicts", { title: "Terreno de 900 m2" }],
    ["a price too low to be what it seems", { amount: 15_000 }],
  ])("%s", (_name, over) => expect(verdict(over)).toBeNull());
  it("a point the official maps call rural or flooded", () => {
    expect(verdict({ geo }, map({}))).not.toBeNull();
    expect(verdict({ geo }, map({ category: "rural" }))).toBeNull();
    expect(verdict({ geo }, map({ flood: "media" }))).toBeNull();
  });
  it("a title that names another place", () => {
    const elsewhere = Array.from({ length: 3 }, () => reading({ place: "Balneario Lejano", area: "", title: "Lote" }));
    const { rows } = build([...around(), ...elsewhere, cheap({ title: "Terreno de 640 m2 en Balneario Lejano" })]);
    expect(find(rows, "infocasas:1")).toMatchObject({ titlePlace: "Balneario Lejano", opportunity: null });
  });
  it.each([["Solana del Mar (Norte", "Lote"], ["Gerona (Km 110)", "Lote en Gerona Km 110"], ["Dr. Francisco Soca", "Lote en Dr, Francisco Soca"], ["C++ *", "Lote"]])(
    "a portal's place name is a name, not a pattern: %s", (place, title) => {
      const { rows } = build([...around(), reading({ place, area: "" }), cheap({ title, place, area: "" })]);
      expect(find(rows, "infocasas:1")).toMatchObject({ place, titlePlace: null });
      expect(find(rows, "infocasas:1").zone).toMatch(/^maldonado\/[a-z0-9-]+$/);
    });
  it("a place that grows, on its own", () => {
    expect(find(build([...around(), cheap({ amount: 63_000 })]).rows, "infocasas:1").opportunity).toBeNull();
  });
});

describe("building to rent", () => {
  it("leaves the room up to a finished house, with year and January apart", () => {
    const { rent, opportunity } = find(build([...around(), cheap()], undefined, HOUSES).rows, "infocasas:1");
    expect(rent).toMatchObject({ bedrooms: 2, houseUsd: 210_000, roomUsdM2: 2_100, place: "Ocean Park", annual: { rentUsd: 800 }, january: { usd: 6_000 } });
    expect(opportunity?.reasons).toEqual(["price", "rent", "growth"]);
  });
  it("needs a lot a house fits on and that asks less than similar ones", () => {
    const rows = build([...around(), cheap({ amount: 63_000 })], undefined, HOUSES).rows;
    expect(find(rows, "infocasas:1")).toMatchObject({ rent: { roomUsdM2: expect.any(Number) }, opportunity: null });
    expect(find(build([...around(), reading({ id: "infocasas:2", declared: 9_000, amount: 200_000 })], undefined, HOUSES).rows, "infocasas:2").rent).toBeNull();
  });
});

describe("the place", () => {
  it("uses its own census figure, or says it is the one around it", () => {
    expect(growthOf({ department: "Maldonado", place: "Balneario Buenos Aires", within: "" })).toMatchObject({ own: true, dwellingsPct: expect.any(Number) });
    expect(growthOf({ department: "Maldonado", place: "Montoya", within: "La Barra" })).toMatchObject({ own: false, place: "La Barra" });
    expect(growthOf({ department: "Montevideo", place: "Pocitos", within: "" })).toBeNull();
  });
});

describe("dollars typed as pesos", () => {
  const farm = (over: Partial<LandReading>) => reading({ id: "infocasas:1", rural: true, title: "Chacra de 5 hectáreas", declared: 50_000, place: "Pueblo Solo", ...over });
  it("leave the directory, and stop being a reference", () => {
    const { rows, meta } = build([...around(), cheap({ amount: 200_000, currency: "UYU" }), cheap({ id: "infocasas:2", amount: 62_000 * 40, currency: "UYU" })]);
    expect(meta.refused).toEqual({ currency: 1 });
    expect(rows.map(row => row.key)).not.toContain("infocasas-1");
    expect(find(rows, "infocasas:2").price).toMatchObject({ usd: 62_000, currency: "UYU" });
    expect(rows.flatMap(row => row.compare?.keys ?? [])).not.toContain("infocasas-1");
  });
  it("with nothing to compare, only a farm nobody would sell at that price leaves", () => {
    expect(build([farm({ amount: 350_000, currency: "UYU" })]).meta.refused).toEqual({ currency: 1 });
    expect(build([farm({ amount: 4_000_000, currency: "UYU" })]).rows).toHaveLength(1);
    expect(build([reading({ place: "Pueblo Solo", amount: 250_000, currency: "UYU" })]).rows).toHaveLength(1);
  });
});

describe("the directory", () => {
  it("puts opportunities first and shows one of two equal adverts", () => {
    const twin = cheap({ id: "infocasas:3" });
    const { rows, meta } = build([...around(), cheap(), twin]);
    expect(rows.slice(0, 2).map(row => row.key).sort()).toEqual(["infocasas-1", "infocasas-3"]);
    expect(rows.filter(row => row.repeated)).toHaveLength(1);
    expect(find(rows, "infocasas:1").twins).toEqual(["infocasas-3"]);
    expect(meta.opportunities.solid).toBe(1);
  });
  it("counts what it leaves out and draws each zone where its adverts are", () => {
    const { rows, meta } = build([...around({ geo: { lat: -34.88, lng: -55.05 } }), reading({ amount: 1 })]);
    expect(meta.refused).toEqual({ placeholder: 1 });
    expect(meta.zones[0]).toMatchObject({ key: "maldonado/ocean-park", within: "Punta Ballena", lat: -34.88, lng: -55.05, adverts: 12, lots: { n: 12 } });
    // The place that contains it has the same adverts, though none names it as its own.
    expect(meta.zones[1]).toMatchObject({ key: "maldonado/punta-ballena", place: "Punta Ballena", within: "", adverts: 12 });
    expect(rows[0]!.zones).toEqual(["maldonado/ocean-park", "maldonado/punta-ballena"]);
  });
  it("a point many plots share marks a zone: nobody asks the maps for it", () => {
    const shared = build(around({ geo: { lat: -34.88, lng: -55.05 } })).rows;
    expect(new Set(shared.map(row => row.geo!.precision))).toEqual(new Set(["shared"]));
    expect(pointsToAsk(shared, new Map(), 10)).toEqual([]);
    expect(pointsToAsk(build([cheap({ geo: { lat: -34.9, lng: -55 } })]).rows, new Map(), 10)).toHaveLength(1);
  });
  it("publishes no private field, and no phone or mail of who sells", () => {
    const channel = { value: "+59899123456", sourceUrl: "https://casasweb.com/VENTA_Terreno_CW1", observedAt: NOW, label: "Teléfono" };
    const land = cheap({
      id: "casasweb:CW1", source: "casasweb", url: channel.sourceUrl, detailReadAt: NOW, stream: "terrenos",
      advertiser: { sellerType: "inmobiliaria", publicContact: { version: 1, channels: [{ ...channel, kind: "phone" }, { ...channel, kind: "email", value: "ventas@ejemplo.uy" }] } } as never,
    });
    const text = JSON.stringify(build([land]).rows);
    expect(text).toContain("casasweb-cw1");
    for (const field of ["sellerKey", "portal", "declared", "detailReadAt", "detailTriedAt", "stream", "publicContact"]) expect(text).not.toContain(`"${field}"`);
    expect(text).not.toMatch(/99123456|ejemplo\.uy/);
  });
  it("keeps the limits the documentation explains", () => {
    expect(LAND_POLICY).toMatchObject({ gap: { terreno: 20, chacra: 30 }, rentGap: 10, gapMax: 55, spread: 0.6, tight: 0.45, roomUsdM2: 1_500, growthPct: 25 });
  });
});
