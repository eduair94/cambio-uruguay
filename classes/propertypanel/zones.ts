// What the owners' panel says of a whole zone: one summary per operation, neighbourhood and type of home.
//
// Pure. Homes are counted, not adverts: the same home on three portals is one. Agencies are the ones of
// agencies.ts, so a firm with two names appears once.
import { quantile } from "../propertyyield/estimate";
import type { Agency } from "./agencies";
import { dayOf } from "./spells";
import type { Spell } from "./time";
import type { PanelRow } from "./types";
import { flatten } from "../rentals/normalize";

export const ZONE_POLICY = Object.freeze({ days: 30, minimum: 8, agencies: 10 });

export interface PanelZone {
  /** `rent|montevideo|pocitos|apartamento`. */
  id: string;
  operation: "rent" | "sale";
  department: string;
  /** Empty: the adverts of the department that name no neighbourhood. */
  neighborhood: string;
  propertyType: string;
  homes: number;
  /** Homes on offer published in the last 30 days, and homes whose last change of price, in those days,
   *  was down or up. */
  entered: number;
  lowered: number;
  raised: number;
  /** Adverts for rent that left, and in how many days: the last 30 we can tell. An advert counts as gone
   *  ten days after we last saw it, and before December 2026 nobody kept them. Null for sales. */
  left: number | null;
  leftDays: number;
  /** Half of the homes on offer have been published for longer; null with few of them. */
  ageDays: number | null;
  /** What is asked, in dollars: the middle, and the range of the central half. */
  byBedrooms: { bedrooms: number; n: number; lowUsd: number; usd: number; highUsd: number }[];
  /** Who has more homes there, and how far from their estimates it asks (median). */
  agencies: { id: string; name: string; homes: number; gapPct: number | null }[];
}

export const zoneIdOf = (row: Pick<PanelRow, "zone" | "propertyType">): string => `${row.zone}|${row.propertyType}`;

const median = (values: number[], minimum: number = ZONE_POLICY.minimum): number | null => (values.length < minimum ? null : quantile([...values].sort((a, b) => a - b), 0.5));

function group<T>(items: Iterable<T>, keyOf: (item: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    if (key === null) continue;
    const list = groups.get(key);
    if (list) list.push(item);
    else groups.set(key, [item]);
  }
  return groups;
}

export function buildZones(rows: readonly PanelRow[], agencies: readonly Agency[], spells: readonly Spell[], { today, from, to }: { today: number; from: number; to: number }): PanelZone[] {
  const names = new Map(agencies.map(agency => [agency.id, agency.name])), left = new Map<string, number>();
  for (const spell of spells) {
    if (!spell.gone || spell.end > to || spell.end <= to - ZONE_POLICY.days) continue;
    const id = ["rent", flatten(spell.department), flatten(spell.neighborhood), spell.propertyType].join("|");
    left.set(id, (left.get(id) ?? 0) + spell.gone);
  }
  const leftDays = Math.min(ZONE_POLICY.days, Math.max(0, to - from + 1));
  const recent = (day: string | null): boolean => day !== null && today - dayOf(day) <= ZONE_POLICY.days;
  return [...group<PanelRow>(rows, zoneIdOf)].map(([id, adverts]): PanelZone => {
    const own = [...group(adverts, row => row.home).values()];
    // One advert per home: the oldest, which is when the home came out, with the last change of any of them.
    const homes = own.map(copies => {
      const first = copies.reduce((a, b) => ((b.since ?? "9") < (a.since ?? "9") ? b : a)), moved = copies.reduce((a, b) => ((b.changedOn ?? "") > (a.changedOn ?? "") ? b : a));
      return { ...first, changedOn: moved.changedOn, lastPct: moved.lastPct };
    });
    const { operation, department, neighborhood, propertyType } = homes[0]!;
    const moved = homes.filter(row => recent(row.changedOn));
    return {
      id, operation, department, neighborhood, propertyType, homes: homes.length,
      entered: homes.filter(row => recent(row.since)).length,
      lowered: moved.filter(row => (row.lastPct ?? 0) < 0).length, raised: moved.filter(row => (row.lastPct ?? 0) > 0).length,
      left: operation === "rent" && leftDays > 0 ? Math.round(left.get(id) ?? 0) : null, leftDays,
      ageDays: median(homes.flatMap(row => (row.since ? [today - dayOf(row.since)] : []))),
      byBedrooms: [...group(homes, row => (row.bedrooms === null ? null : String(row.bedrooms)))].flatMap(([bedrooms, alike]) => {
        if (alike.length < ZONE_POLICY.minimum) return [];
        const prices = alike.map(row => row.priceUsd).sort((a, b) => a - b), at = (share: number) => Math.round(quantile(prices, share));
        return [{ bedrooms: Number(bedrooms), n: alike.length, lowUsd: at(0.25), usd: at(0.5), highUsd: at(0.75) }];
      }).sort((a, b) => a.bedrooms - b.bedrooms),
      // An agency has a home when any of its adverts there is one of the home's.
      agencies: [...group(adverts.filter(row => row.lead), row => row.agencyId)].sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0])).slice(0, ZONE_POLICY.agencies)
        .map(([agencyId, its]) => {
          const gap = median(its.flatMap(row => (row.estimate ? [row.estimate.gapPct] : [])), 3);
          return { id: agencyId, name: names.get(agencyId) ?? "", homes: its.length, gapPct: gap === null ? null : Number(gap.toFixed(1)) };
        }),
    };
  });
}
