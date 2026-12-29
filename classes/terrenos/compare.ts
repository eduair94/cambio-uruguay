import { haversineKm } from "../precios/geo";
import { quantile } from "../marketseries/stats";
import { HECTARE } from "./area";
import { zoneKey } from "./zones";
import type { LandComparison, LandKind, LandRow } from "./types";

/**
 * Measured on 5,292 different lots on sale (InfoCasas, 2026-12-26), each one predicted from the
 * adverts of OTHER sellers and compared with what it really asks: see docs/app/TERRENOS.md.
 */
export const COMPARE_POLICY = Object.freeze({
  /** Similar adverts used, at most, and the fewest that say something. */
  take: 14, minimum: 8, sellers: 4,
  /** One agency's adverts are one opinion: two of them at most. */
  perSeller: 2,
  /** Surfaces from 1/2.5 to 2.5 times this one's. */
  band: 2.5,
  /** Twice the surface asks some 20 % less per m². */
  sizeSlope: -0.33,
  weight: 0.6,
});

interface Lot {
  row: LandRow;
  seller: string;
  area: number;
  price: number;
  own: boolean;
  gated: boolean;
  sea: number | null;
  tall: boolean;
  zone: string;
  parent: string;
  twin: string;
}

/** A price in pesos this far below what similar land asks is a price in dollars: the two are 40 times apart. */
const PESOS_GAP_PCT = 85;
/** Without anything to compare it with: no whole farm is offered for less. */
const FARM_MIN_USD = 10_000;

/**
 * Dollars typed with the portal's peso sign: on 2026-12-28 the eleven cheapest adverts in pesos were
 * all that ("$ 790.000" for five hectares with a six-bedroom house), and "cheapest first" opened with
 * them. The advert leaves the directory; its price is not guessed.
 */
export function dollarsInPesos(row: LandRow, compare: LandComparison | undefined): boolean {
  if (row.price.currency !== "UYU") return false;
  return compare ? compare.gapPct >= PESOS_GAP_PCT : row.kind !== "terreno" && row.price.usd < FARM_MIN_USD;
}

const SEA = { front: 0, "200": 1, "500": 2, "1000": 3 } as const;

/** Surfaces compared, by kind. A "campo" is priced by its soil, which no advert states well enough. */
const SURFACES: Partial<Record<LandKind, readonly [number, number]>> = { terreno: [100, 5 * HECTARE], chacra: [HECTARE, 100 * HECTARE] };

/** One place, one whole price and one surface: enough to say what is asked per m². */
function measurable(row: LandRow): boolean {
  const range = SURFACES[row.kind];
  return range !== undefined && row.zone !== null && !row.price.from && row.area !== null && row.area.check !== "conflict" &&
    row.area.m2 >= range[0] && row.area.m2 <= range[1] && (row.price.basis === "total" || row.kind === "chacra");
}
/** What it has to be, besides, to serve as a reference: nothing built and no condition on the title. */
export const comparable = (row: LandRow): boolean => measurable(row) && !row.building && !row.conditions.length && row.titlePlace === null;

function lot(row: LandRow, seller: string): Lot {
  const m2 = row.area!.m2;
  return {
    row, seller, area: Math.log(m2), price: Math.log(row.price.usd / m2), own: row.geo?.precision === "approximate",
    gated: row.facts.gated === true, sea: row.facts.sea ? SEA[row.facts.sea] : null,
    tall: (row.facts.heightM ?? 0) > 12 || (row.facts.floors ?? 0) > 4,
    zone: `${row.kind}|${row.zone}`, parent: `${row.kind}|${zoneKey(row.department, row.within) ?? row.zone}`,
    // One plot offered by three agencies is one asking price, not three.
    twin: `${Math.round(row.price.usd / 500)}|${Math.round(Math.log(m2) / 0.02)}`,
  };
}

/** How unlike two lots are. 0 = same size in the same place with the same traits. */
function distance(a: Lot, b: Lot): number {
  let sum = Math.abs(a.area - b.area) / 0.35;
  if (a.zone !== b.zone) sum += 1.5;
  if (a.gated !== b.gated) sum += 1;
  if ((a.sea === 0) !== (b.sea === 0)) sum += 1;
  else if (a.sea !== null && b.sea !== null) sum += Math.abs(a.sea - b.sea) / 4;
  if (a.tall !== b.tall) sum += 1;
  sum += a.own && b.own ? Math.min(3, haversineKm({ lat: a.row.geo!.lat, lon: a.row.geo!.lng }, { lat: b.row.geo!.lat, lon: b.row.geo!.lng })) : 0.6;
  return sum;
}

function weightedMedian(values: ReadonlyArray<{ value: number; weight: number }>): number {
  const sorted = [...values].sort((a, b) => a.value - b.value);
  const half = sorted.reduce((sum, item) => sum + item.weight, 0) / 2;
  let reached = 0;
  for (const item of sorted) { reached += item.weight; if (reached >= half) return item.value; }
  return sorted.at(-1)!.value;
}

const money = (value: number): number => Number(value.toPrecision(value < 100 ? 3 : 4));

function compareLot(target: Lot, pool: readonly Lot[]): LandComparison | null {
  const band = Math.log(COMPARE_POLICY.band), perSeller = new Map<string, number>(), twins = new Set<string>([target.twin]);
  const near = pool.filter(item => item.row !== target.row && item.seller !== target.seller && Math.abs(item.area - target.area) <= band)
    .map(item => ({ item, away: distance(target, item) })).sort((a, b) => a.away - b.away || a.item.row.key.localeCompare(b.item.row.key));
  const chosen: typeof near = [];
  for (const candidate of near) {
    const used = perSeller.get(candidate.item.seller) ?? 0;
    if (used >= COMPARE_POLICY.perSeller || twins.has(candidate.item.twin)) continue;
    perSeller.set(candidate.item.seller, used + 1); twins.add(candidate.item.twin);
    chosen.push(candidate);
    if (chosen.length === COMPARE_POLICY.take) break;
  }
  if (chosen.length < COMPARE_POLICY.minimum || perSeller.size < COMPARE_POLICY.sellers) return null;
  const adjusted = chosen.map(({ item, away }) => ({
    value: item.price + COMPARE_POLICY.sizeSlope * (target.area - item.area), weight: Math.exp(-COMPARE_POLICY.weight * away),
  }));
  const sorted = adjusted.map(item => item.value).sort((a, b) => a - b);
  const p25 = Math.exp(quantile(sorted, 0.25)), p75 = Math.exp(quantile(sorted, 0.75)), median = Math.exp(weightedMedian(adjusted));
  const m2 = target.row.area!.m2, places = new Map<string, number>();
  for (const { item } of chosen) places.set(item.row.place, (places.get(item.row.place) ?? 0) + 1);
  return {
    n: chosen.length, sellers: perSeller.size, p25: money(p25), median: money(median), p75: money(p75),
    expectedUsd: Math.round(median * m2 / 100) * 100, gapPct: Math.round(100 * (1 - target.row.price.usd / (median * m2))),
    spread: Number((p75 / p25 - 1).toFixed(2)),
    minM2: Math.min(...chosen.map(({ item }) => item.row.area!.m2)), maxM2: Math.max(...chosen.map(({ item }) => item.row.area!.m2)),
    places: [...places].sort((a, b) => b[1] - a[1]).map(([name]) => name).slice(0, 4), keys: chosen.slice(0, 8).map(({ item }) => item.row.key),
  };
}

/** Comparison with `rows` of every one of `targets` that can have one, by row key. `sellers` gives each advert's publisher. */
export function compareLots(rows: readonly LandRow[], sellers: ReadonlyMap<string, string>, targets = rows): Map<string, LandComparison> {
  const pools = new Map<string, Lot[]>(), all: Lot[] = [];
  for (const row of rows) {
    if (!comparable(row)) continue;
    const item = lot(row, sellers.get(row.key) ?? row.key);
    all.push(item);
    for (const key of new Set([item.zone, item.parent])) {
      const pool = pools.get(key);
      if (pool) pool.push(item); else pools.set(key, [item]);
    }
  }
  const found = new Map<string, LandComparison>();
  // A lot with a building or with a condition is still worth comparing with bare land: the caller decides.
  for (const row of targets) {
    if (!measurable(row)) continue;
    const target = lot(row, sellers.get(row.key) ?? row.key);
    const result = compareLot(target, [...new Set([...(pools.get(target.parent) ?? []), ...(pools.get(target.zone) ?? [])])]);
    if (result) found.set(row.key, result);
  }
  return found;
}
