import type { YieldModel } from "../propertyyield/estimate";
import { quantile } from "../marketseries/stats";
import { comparable, compareLots, dollarsInPesos } from "./compare";
import { growthOf } from "./growth";
import { landRow, sellerOf, type LandRefusal, type LandStored } from "./project";
import { rentCase } from "./rent";
import { soilKey } from "./soil";
import { landOpportunity, landRank } from "./verdict";
import { markTitlePlaces, placeRows, zoneAnchors } from "./zones";
import type { LandKind, LandRow, LandSoil } from "./types";

/** One place of the directory with the ones inside it: what its bare lots ask, and where the map draws it. */
export interface LandZone {
  key: string;
  department: string;
  place: string;
  within: string;
  lat: number | null;
  lng: number | null;
  adverts: number;
  opportunities: number;
  /** Bare lots with their own surface and whole price; quartiles only with eight or more. */
  lots: { n: number; sellers: number; p25UsdM2: number; medianUsdM2: number; p75UsdM2: number; medianUsd: number; medianM2: number } | null;
}

export interface LandCatalogMeta {
  key: "uy-land";
  version: 1;
  generatedAt: string;
  usdUyu: number;
  total: number;
  kinds: Record<LandKind, number>;
  opportunities: { solid: number; exploratory: number; price: number; rent: number; growth: number };
  /** Adverts read and not published, by reason. */
  refused: Partial<Record<LandRefusal, number>>;
  compared: number;
  located: number;
  soils: number;
  zones: LandZone[];
}

export interface LandCatalogInput {
  stored: readonly LandStored[];
  /** `null` when the homes could not be loaded: lands publish without a rent case. */
  market: Pick<YieldModel, "homesIn"> | null;
  now: string;
  usdUyu: number;
}
export interface LandCatalog { rows: LandRow[]; meta: LandCatalogMeta }

/** Everything about each advert that does not depend on the official maps. */
export interface LandDraft {
  rows: LandRow[];
  sellers: ReadonlyMap<string, string>;
  refused: LandCatalogMeta["refused"];
  now: string;
  usdUyu: number;
}

/** Same place, surface within 2 % and price within 1 %: the same land offered twice, most likely. */
function markTwins(rows: readonly LandRow[]): void {
  const groups = new Map<string, LandRow[]>();
  for (const row of rows) {
    if (!row.zone || !row.area) continue;
    const list = groups.get(row.zone);
    if (list) list.push(row); else groups.set(row.zone, [row]);
  }
  const complete = (row: LandRow) => (row.geo?.precision === "approximate" ? 100 : 0) + (row.area!.check === "confirmed" ? 50 : 0) + Math.min(30, row.images.length);
  for (const list of groups.values()) {
    list.sort((a, b) => a.price.usd - b.price.usd || a.key.localeCompare(b.key));
    list.forEach((row, index) => {
      for (let next = index + 1; next < list.length && list[next]!.price.usd <= row.price.usd * 1.01; next++) {
        const other = list[next]!;
        if (Math.abs(other.area!.m2 - row.area!.m2) > row.area!.m2 * 0.02) continue;
        if (row.twins.length < 6) row.twins.push(other.key);
        if (other.twins.length < 6) other.twins.push(row.key);
        (complete(other) > complete(row) ? row : other).repeated = true;
      }
    });
  }
}

const significant = (value: number): number => Number(value.toPrecision(3));

function zoneTable(rows: readonly LandRow[], sellers: ReadonlyMap<string, string>): LandZone[] {
  const anchors = zoneAnchors(rows), groups = new Map<string, LandRow[]>();
  for (const row of rows) for (const key of row.zones) { const list = groups.get(key); if (list) list.push(row); else groups.set(key, [row]); }
  return [...groups].map(([key, list]): LandZone => {
    const lots = list.filter(row => row.kind === "terreno" && comparable(row) && !row.repeated && row.area!.m2 <= 5_000);
    const publishers = new Set(lots.map(row => sellers.get(row.key) ?? row.key));
    const at = (values: number[], p: number) => quantile([...values].sort((a, b) => a - b), p);
    const unit = lots.map(row => row.usdM2!), anchor = anchors.get(key);
    // Without an advert of its own, the place is only known as the one that contains these.
    const own = list.find(row => row.zone === key);
    return {
      key, department: list[0]!.department, place: own ? own.place : list[0]!.within, within: own ? list.find(row => row.zone === key && row.within)?.within ?? "" : "",
      lat: anchor?.lat ?? null, lng: anchor?.lng ?? null, adverts: list.length, opportunities: list.filter(row => row.opportunity && !row.repeated).length,
      lots: lots.length >= 8 && publishers.size >= 3 ? {
        n: lots.length, sellers: publishers.size, p25UsdM2: significant(at(unit, 0.25)), medianUsdM2: significant(at(unit, 0.5)), p75UsdM2: significant(at(unit, 0.75)),
        medianUsd: Math.round(at(lots.map(row => row.price.usd), 0.5)), medianM2: Math.round(at(lots.map(row => row.area!.m2), 0.5)),
      } : null,
    };
  }).sort((a, b) => b.adverts - a.adverts || a.key.localeCompare(b.key));
}

/** Reads, places and compares every stored advert. Pure: the job reads, this decides, the store writes. */
export function draftLandCatalog(input: LandCatalogInput): LandDraft {
  const read: LandRow[] = [], sellers = new Map<string, string>(), refused: LandCatalogMeta["refused"] = {};
  for (const stored of input.stored) {
    const row = landRow(stored, input.now, input.usdUyu);
    if (typeof row === "string") { refused[row] = (refused[row] ?? 0) + 1; continue; }
    read.push(row);
    sellers.set(row.key, sellerOf(stored.listing));
  }
  placeRows(read);
  markTitlePlaces(read);
  // Before the rest are compared: a wrong price must not be anybody's reference.
  const inPesos = compareLots(read, sellers, read.filter(row => row.price.currency === "UYU"));
  const rows = read.filter(row => !dollarsInPesos(row, inPesos.get(row.key)));
  if (rows.length < read.length) refused.currency = read.length - rows.length;
  markTwins(rows);
  const comparisons = compareLots(rows, sellers);
  for (const row of rows) {
    row.compare = comparisons.get(row.key) ?? null;
    row.rent = input.market ? rentCase(row, input.market) : null;
    row.growth = growthOf(row);
  }
  return { rows, sellers, refused, now: input.now, usdUyu: input.usdUyu };
}

/** The directory to publish: the draft with what the official maps say, judged and in order. */
export function finishLandCatalog({ rows, sellers, refused, now, usdUyu }: LandDraft, soils: ReadonlyMap<string, LandSoil>): LandCatalog {
  for (const row of rows) {
    // A point several plots share marks a development or a neighbourhood: its category is not this plot's.
    row.soil = row.geo?.precision === "approximate" ? soils.get(soilKey(row.geo)) ?? null : null;
    row.opportunity = landOpportunity(row);
    row.rank = landRank(row);
  }
  rows.sort((a, b) => b.rank - a.rank || b.freshAt.localeCompare(a.freshAt) || a.key.localeCompare(b.key));
  const count = (test: (row: LandRow) => boolean) => rows.reduce((sum, row) => sum + (test(row) ? 1 : 0), 0);
  const shown = (test: (row: LandRow) => boolean) => count(row => !row.repeated && row.opportunity !== null && test(row));
  return {
    rows,
    meta: {
      key: "uy-land", version: 1, generatedAt: now, usdUyu, total: rows.length,
      kinds: { terreno: count(row => row.kind === "terreno"), chacra: count(row => row.kind === "chacra"), campo: count(row => row.kind === "campo") },
      opportunities: {
        solid: shown(row => row.opportunity!.level === "solid"), exploratory: shown(row => row.opportunity!.level === "exploratory"),
        price: shown(row => row.opportunity!.reasons.includes("price")), rent: shown(row => row.opportunity!.reasons.includes("rent")),
        growth: shown(row => row.opportunity!.reasons.includes("growth")),
      },
      refused, compared: count(row => row.compare !== null), located: count(row => row.geo !== null), soils: count(row => row.soil !== null),
      zones: zoneTable(rows, sellers),
    },
  };
}

/** Points of the catalogue whose land category was never asked, the opportunities first. */
export function pointsToAsk(rows: readonly LandRow[], known: ReadonlyMap<string, LandSoil>, limit: number): Array<{ key: string; lat: number; lng: number }> {
  const points = new Map<string, { key: string; lat: number; lng: number }>();
  for (const row of [...rows].sort((a, b) => Number(b.opportunity !== null) - Number(a.opportunity !== null) || b.rank - a.rank)) {
    if (row.geo?.precision !== "approximate") continue;
    const key = soilKey(row.geo);
    if (!known.has(key) && !points.has(key)) points.set(key, { key, lat: row.geo.lat, lng: row.geo.lng });
    if (points.size >= limit) break;
  }
  return [...points.values()];
}

