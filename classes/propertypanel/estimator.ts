// What a home nobody published yet would ask: the estimate of the panel, for the features a person types.
//
// Pure. The daily job leaves what the model learned from the whole country and the adverts it compares
// with; one question reads only the adverts of its zone and gets the same figure the panel would give
// (tests/propertypanel/estimator.test.ts compares both). docs/app/PROPERTY_PANEL.md, «Estimador».
import { buildAskingModel, DIVERSE_DEPARTMENTS, type AskingModel, type AskingObservation, type HomeFeatures, type LearnedAsking } from "../propertyyield/askingModel";
import { banded, quantile, YIELD_POLICY } from "../propertyyield/estimate";
import { bedroomsKey, zoneKeys } from "../propertyyield/observations";
import { februaryOf, januaryOf } from "../propertyyield/seasonalSource";
import type { SeasonalRentalListing, YieldScope } from "../propertyyield/types";
import { flatten } from "../rentals/normalize";
import { timeModelFrom, type LearnedTime, type TimeCheck, type TimeEstimate } from "./time";
import type { PanelAccuracy } from "./types";

type Operation = "rent" | "sale";

/** One advert the estimator compares with. */
export interface EstimatorHome { id: string; operation: Operation; home: AskingObservation }

/** A place a person can choose, with how many adverts of each operation it has. */
export interface EstimatorZone { department: string; name: string; neighborhood: string; locality: string; rent: number; sale: number }

export interface EstimatorModel {
  generatedAt: string;
  usdUyu: number;
  learned: Record<Operation, LearnedAsking>;
  accuracy: Record<Operation, PanelAccuracy>;
  time: { learned: LearnedTime; check: TimeCheck };
  zones: EstimatorZone[];
}

export const ESTIMATOR_POLICY = Object.freeze({
  /** Adverts a place needs to be offered. */
  zoneAdverts: 3,
  comparables: 12,
  /** Prices whose weeks are told, against the estimate, in percent: one per band the time model tells apart. */
  gaps: [-10, 0, 10, 20],
});

/** What some portals write where a place goes. */
const NOT_A_PLACE = new Set(["uruguay", "otra", "otras", "otro", "otros", "sin dato", "4 h"]);
const SMALL_WORDS = new Set(["de", "del", "la", "las", "los", "el", "y"]);

/** «PUNTA CARRETAS», «solymar» and «Punta Del Este» as a person writes them. */
export function placeLabel(name: string): string {
  const flat = name === name.toUpperCase() || name === name.toLowerCase();
  return name.trim().split(/\s+/).map((word, i) => {
    const lower = word.toLowerCase();
    if (i > 0 && SMALL_WORDS.has(lower)) return lower;
    return flat && /^\p{L}/u.test(word) ? lower.charAt(0).toUpperCase() + lower.slice(1) : word;
  }).join(" ");
}

/** The places of the adverts. A name twice in a department (a barrio of two towns) is the one with most. */
function zonesOf(homes: readonly EstimatorHome[]): EstimatorZone[] {
  const places = new Map<string, EstimatorZone>();
  for (const { operation, home: { department, neighborhood, locality } } of homes) {
    const spots = [{ name: neighborhood || locality, neighborhood, locality }];
    // A small department is a place too: many of its adverts name no other.
    if (!DIVERSE_DEPARTMENTS.has(flatten(department))) spots.push({ name: department, neighborhood: "", locality: "" });
    for (const spot of spots) {
      if (!department || !spot.name || NOT_A_PLACE.has(flatten(spot.name))) continue;
      const key = [department, spot.neighborhood, spot.locality].map(flatten).join("|");
      const place = places.get(key) ?? { ...spot, department, name: placeLabel(spot.name), rent: 0, sale: 0 };
      place[operation]++;
      places.set(key, place);
    }
  }
  const byName = new Map<string, EstimatorZone>();
  for (const place of [...places.values()].sort((a, b) => b.rent + b.sale - a.rent - a.sale)) {
    const key = `${flatten(place.department)}|${flatten(place.name)}`, known = byName.get(key);
    if (known) { known.rent = Math.max(known.rent, place.rent); known.sale = Math.max(known.sale, place.sale); } else byName.set(key, { ...place });
  }
  return [...byName.values()].filter(zone => zone.rent + zone.sale >= ESTIMATOR_POLICY.zoneAdverts)
    .sort((a, b) => a.department.localeCompare(b.department, "es") || a.name.localeCompare(b.name, "es"));
}

export function estimatorOf(models: Record<Operation, AskingModel>, rest: Omit<EstimatorModel, "learned" | "zones">): { homes: EstimatorHome[]; model: EstimatorModel } {
  const homes = (["rent", "sale"] as const).flatMap(operation => models[operation].observations.map(home => ({ id: `${operation}|${home.id}`, operation, home })));
  return { homes, model: { ...rest, learned: { rent: models.rent.learned(), sale: models.sale.learned() }, zones: zonesOf(homes) } };
}

export interface EstimatorQuestion {
  operation: Operation | "season";
  department: string;
  /** Barrio, or the town where a department has none. */
  zone: string;
  propertyType: "apartamento" | "casa";
  bedrooms: number;
  bathrooms: number | null;
  areaM2: number | null;
  garage: boolean;
  furnished: boolean;
  brandNew: boolean;
  /** What the owner thinks of asking. */
  asking: { amount: number; currency: "USD" | "UYU" } | null;
}

/** PURE. The question of a query string, or null when it is not one. */
export function questionOf(query: Record<string, unknown>): EstimatorQuestion | null {
  const text = (key: string): string => (typeof query[key] === "string" ? query[key].trim().slice(0, 80) : "");
  const number = (key: string, low: number, high: number): number | null | undefined => {
    if (!text(key)) return null;
    const value = Number(text(key));
    return Number.isFinite(value) && value >= low && value <= high ? value : undefined;
  };
  const operation = text("operation"), propertyType = text("type"), bedrooms = number("bedrooms", 0, 20), currency = text("currency") || "USD";
  const bathrooms = number("bathrooms", 0, 20), areaM2 = number("area", 15, 2_000), asking = number("asking", 1, 100_000_000);
  if (!["rent", "sale", "season"].includes(operation) || !["apartamento", "casa"].includes(propertyType) || !["USD", "UYU"].includes(currency)) return null;
  if (!text("department") || !text("zone") || bedrooms === null || !Number.isInteger(bedrooms) || [bathrooms, areaM2, asking].includes(undefined)) return null;
  const said = (key: string): boolean => text(key) === "1";
  const place = { department: text("department"), zone: text("zone"), propertyType: propertyType as "apartamento" | "casa", bedrooms: bedroomsKey(bedrooms)! };
  // What does not change an answer is not kept: the same question is asked, and cached, once.
  if (operation === "season") return { operation, ...place, bathrooms: null, areaM2: null, garage: false, furnished: false, brandNew: false, asking: null };
  return {
    operation: operation as "rent" | "sale", ...place, bathrooms: bathrooms || null, areaM2: areaM2 && Math.round(areaM2), garage: said("garage"), furnished: operation === "rent" && said("furnished"), brandNew: said("new"),
    asking: asking ? { amount: asking, currency: currency as "USD" | "UYU" } : null,
  };
}

export const zoneOf = (model: Pick<EstimatorModel, "zones">, question: EstimatorQuestion): EstimatorZone | null =>
  model.zones.find(zone => flatten(zone.department) === flatten(question.department) && flatten(zone.name) === flatten(question.zone)) ?? null;

/** The keys of a place, narrowest first: what to read, one step at a time. */
export const stepsOf = (zone: EstimatorZone): [YieldScope, string][] => {
  const keys = zoneKeys(zone.department, zone.locality, zone.neighborhood);
  return (["barrio", "localidad", "departamento"] as const).flatMap(scope => (keys[scope] ? [[scope, keys[scope]!] as [YieldScope, string]] : []));
};

export interface EstimatorAnswer {
  usd: number;
  lowUsd: number;
  highUsd: number;
  n: number;
  scope: YieldScope;
  errorPct: number | null;
  typicalAreaM2: number | null;
  /** Page keys of the most alike, best first, and what each would ask with these features. */
  comparables: { key: string; usd: number }[];
  /** What the owner thinks of asking, against the estimate. */
  asking: { usd: number; gapPct: number; position: "below" | "within" | "above" } | null;
  /** Only rentals, and only the portals whose weeks came true (time.ts). */
  time: { source: string; at: ({ gapPct: number; asked: boolean } & Pick<TimeEstimate, "fromWeeks" | "halfWeeks" | "toWeeks">)[] }[];
}

/** PURE. `homes`: every advert of that step's zone with a bedroom more or less. */
export function answerWith(model: EstimatorModel, question: EstimatorQuestion & { operation: Operation }, zone: EstimatorZone, [scope, key]: [YieldScope, string], homes: readonly EstimatorHome[]): EstimatorAnswer | null {
  const { operation, propertyType, bathrooms, areaM2, garage, furnished, brandNew } = question, bedrooms = bedroomsKey(question.bedrooms)!;
  const home: HomeFeatures = {
    department: zone.department, locality: zone.locality, neighborhood: zone.neighborhood, propertyType, bedrooms, bathrooms, areaM2, garage,
    // A sale advert does not say it, so the model has no value for it.
    furnished: operation === "rent" && furnished, brandNew, point: null,
  };
  const found = buildAskingModel(homes.map(row => row.home), model.learned[operation]).estimate(home, { [scope]: key });
  if (!found) return null;
  const askingUsd = question.asking && (question.asking.currency === "USD" ? question.asking.amount : question.asking.amount / model.usdUyu);
  const gapOf = (usd: number): number => Number((100 * (usd / found.usd - 1)).toFixed(1));
  const asked = askingUsd ? gapOf(askingUsd) : null;
  const time = timeModelFrom(model.time.learned, model.time.check);
  const gaps = [...ESTIMATOR_POLICY.gaps.map(gapPct => ({ gapPct, asked: false })), ...(asked === null ? [] : [{ gapPct: asked, asked: true }])].sort((a, b) => a.gapPct - b.gapPct);
  return {
    usd: Math.round(found.usd), lowUsd: Math.round(found.lowUsd), highUsd: Math.round(found.highUsd), n: found.n, scope: found.scope, errorPct: found.errorPct,
    typicalAreaM2: found.typicalAreaM2 === null ? null : Math.round(found.typicalAreaM2),
    comparables: found.comparables.slice(0, ESTIMATOR_POLICY.comparables).map(({ id, adjustedUsd }) => ({ key: id, usd: Math.round(adjustedUsd) })),
    asking: askingUsd ? { usd: Math.round(askingUsd), gapPct: asked!, position: askingUsd < found.lowUsd ? "below" : askingUsd > found.highUsd ? "above" : "within" } : null,
    time: operation !== "rent" ? [] : model.time.learned.portals.flatMap(({ source }) => {
      const at = gaps.flatMap(gap => {
        const weeks = time.of({ source, department: zone.department, neighborhood: zone.neighborhood, propertyType, bedrooms, gapPct: gap.gapPct });
        return weeks ? [{ ...gap, fromWeeks: weeks.fromWeeks, halfWeeks: weeks.halfWeeks, toWeeks: weeks.toWeeks }] : [];
      });
      return at.length ? [{ source, at }] : [];
    }),
  };
}

export interface SeasonAnswer {
  scope: YieldScope;
  /** Day of the newest reading behind it: the summer is read once a week, apart from the rest. */
  readAt: string;
  /** What owners ask for the whole period, in dollars. `year` is the one it begins in. */
  periods: { key: "enero" | "febrero" | "reveillon"; year: number; lowUsd: number; usd: number; highUsd: number; n: number }[];
}

export type SeasonRow = Pick<SeasonalRentalListing, "department" | "locality" | "neighborhood" | "propertyType" | "bedrooms" | "seasons" | "sellerName" | "lastSeen">;
type Seasons = SeasonalRentalListing["seasons"];

const SEASON_PERIODS: readonly [SeasonAnswer["periods"][number]["key"], (seasons: Seasons) => number | null, readonly string[]][] = [
  ["enero", januaryOf, ["enero", "pqenero", "sqenero"]], ["febrero", februaryOf, ["febrero", "pqfebrero", "sqfebrero"]],
  ["reveillon", seasons => seasons.find(season => season.key === "reveillon")?.usd ?? null, ["reveillon"]],
];

/** PURE. What the owners of homes with the same type and bedrooms ask for each period of the summer. Two
 *  summers never share a figure: it is the next one that enough of them priced, else the last one gone. A
 *  barrio with only the last one does not hide the next one of its town. */
export function seasonOf(question: EstimatorQuestion, zone: EstimatorZone, listings: readonly SeasonRow[], today: string): SeasonAnswer | null {
  const bedrooms = bedroomsKey(question.bedrooms), alike = listings.filter(row => row.propertyType === question.propertyType && bedroomsKey(row.bedrooms) === bedrooms);
  for (const next of [true, false]) for (const [scope, key] of stepsOf(zone)) {
    let coming = false;
    const here = alike.filter(row => zoneKeys(row.department, row.locality, row.neighborhood)[scope] === key), used = new Set<string>();
    const periods = SEASON_PERIODS.flatMap(([period, priceOf, keys]) => {
      const own = here.map(row => ({ row, seasons: row.seasons.filter(season => keys.includes(season.key)) }));
      const ends = new Map<number, string>();
      for (const { begins, days } of own.flatMap(({ seasons }) => seasons)) {
        const year = Number(begins.slice(0, 4)), end = new Date(Date.parse(begins) + days * 86_400_000).toISOString().slice(0, 10);
        if (end > (ends.get(year) ?? "")) ends.set(year, end);
      }
      const ahead = [...ends].filter(([, end]) => end > today).map(([year]) => year).sort((a, b) => a - b);
      const gone = [...ends].filter(([, end]) => end <= today).map(([year]) => year).sort((a, b) => b - a);
      for (const year of [...ahead, ...gone]) {
        const asked = own.flatMap(({ row, seasons }) => { const usd = priceOf(seasons.filter(season => season.begins.startsWith(`${year}-`))); return usd === null ? [] : [{ usd, seller: flatten(row.sellerName), seen: row.lastSeen }]; });
        const values = banded(asked.map(row => row.usd));
        if (values.length < YIELD_POLICY.minimumSeason[scope] || new Set(asked.map(row => row.seller)).size < YIELD_POLICY.minimumSeasonSellers) continue;
        asked.forEach(({ seen }) => used.add(seen));
        coming ||= ahead.includes(year);
        return [{ key: period, year, lowUsd: Math.round(quantile(values, 0.25)), usd: Math.round(quantile(values, 0.5)), highUsd: Math.round(quantile(values, 0.75)), n: values.length }];
      }
      return [];
    });
    if (periods.length && (coming || !next)) return { scope, readAt: [...used].sort().at(-1)!.slice(0, 10), periods };
  }
  return null;
}
