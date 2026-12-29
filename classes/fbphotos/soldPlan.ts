// The sold sweep: which Marketplace lists to read for SOLD items, and in what order.
//
// A sold advert stops coming up in the searches the directories read, and the photo job re-reads
// about 40 item pages a run against ~52.000 listed Facebook items, so one could stay published for
// days as if it were for sale (2026-12-25: a gaming PC sold on the 23rd or 24th, still the first card of
// its search). Facebook has a filter for it: `availability=out of stock` turns the same search into the
// list of what was SOLD. Measured that day, 12 scrolls each (~23 s): «pc gamer» 157 sold, 37 of them still
// published here; «heladera» 70 and 18; the vehicles category 205 and 14. Reading a list answers for
// dozens of adverts at the price of two item pages.
//
// The filter works on text searches and on the `vehicles` category. The `computers`/`electronics` and
// `propertyrentals` categories ignore it, so those are read by words.
import { FB_INTERIOR_LISTS, FB_MODEL_LISTS, FB_MOTO_QUERIES, FB_VEHICLE_LISTS } from "../autos/sources/facebookBrowser";
import { facebookSearches } from "../computadoras/sources/facebook";
import { CORTACESPED_CATEGORIES } from "../cortacesped/registry";
import { specsFor } from "../equipar/classify";
import { EQUIPAR_CATEGORIES } from "../equipar/registry";
import type { MarketplaceSearch } from "../facebook/search";
import { MOVILIDAD_CATEGORIES } from "../movilidad/registry";
import { fbSearchesFor } from "../retail/sources/facebook";
import { TECNOLOGIA_CATEGORIES } from "../tecnologia/registry";

export const SOLD_PARAMS = { availability: "out of stock" } as const;
/** Categories where Facebook applies the filter; any other category answers its usual list. */
const FILTERABLE_CATEGORIES = new Set(["vehicles"]);
const RENTAL_QUERIES = ["alquiler", "alquiler apartamento", "alquiler casa", "alquilo"];
const CAR_BRANDS = ["chevrolet", "volkswagen", "fiat", "renault", "peugeot", "citroen", "hyundai", "suzuki", "toyota", "nissan", "ford"];

/** What identifies a list from one run to the next: where, what, and Facebook's own filters. */
export function soldListId(search: MarketplaceSearch): string {
  const params = Object.entries(search.params ?? {})
    .filter(([name]) => name !== "availability")
    .map(([name, value]) => `${name}=${value}`)
    .sort();
  return [search.location, search.category ? `#${search.category}` : search.query.toLowerCase(), ...params].join("|");
}

/**
 * Every list of the sweep, once: the directories' own searches with Facebook's sold filter, newest first.
 * A text search loses its price bands (the sold list of a word is short enough without them); the
 * vehicles category keeps its price and year ones, which is what makes it reach deep. Interleaved by
 * directory, so the first runs do not spend a day on one of them.
 */
export function soldSearches(): MarketplaceSearch[] {
  const montevideo = (queries: readonly string[]): MarketplaceSearch[] => queries.map(query => ({ location: "montevideo", query }));
  const retail = (categories: Parameters<typeof specsFor>[0]): MarketplaceSearch[] =>
    specsFor(categories).flatMap(spec => fbSearchesFor(spec)).map(({ query, location, params }) => ({ location: location ?? "montevideo", query, params }));
  const directories: MarketplaceSearch[][] = [
    facebookSearches({ fast: false }),
    [...FB_VEHICLE_LISTS, ...FB_MODEL_LISTS, ...montevideo(CAR_BRANDS), ...FB_INTERIOR_LISTS],
    montevideo(FB_MOTO_QUERIES),
    retail(MOVILIDAD_CATEGORIES),
    retail(CORTACESPED_CATEGORIES),
    retail(TECNOLOGIA_CATEGORIES),
    retail(EQUIPAR_CATEGORIES),
    montevideo(RENTAL_QUERIES),
  ];
  const out = new Map<string, MarketplaceSearch>();
  for (let round = 0; directories.some(lists => round < lists.length); round++) {
    for (const lists of directories) {
      const search = lists[round];
      if (!search || (search.category && !FILTERABLE_CATEGORIES.has(search.category))) continue;
      const kept = Object.entries(search.params ?? {}).filter(([name]) => search.category || name === "radius");
      const sold: MarketplaceSearch = {
        location: search.location,
        query: search.query,
        ...(search.category ? { category: search.category } : {}),
        params: { ...Object.fromEntries(kept), ...SOLD_PARAMS },
        sort: "newest",
        // A word with few sales ends on its first page: that says nothing about the session. The vehicles
        // lists are long, so they are the ones that tell a throttled session from a quiet word.
        narrow: !search.category || search.narrow === true,
      };
      const id = soldListId(sold);
      if (!out.has(id)) out.set(id, sold);
    }
  }
  return [...out.values()];
}

/** What the last read of a list found. */
export interface SoldListState {
  id: string;
  readAt: string;
  /** Items a directory was still publishing that the last read proved sold. */
  hits: number;
}

/**
 * The lists of this run: the never read first, in the plan's order, then by how long ago each was read,
 * weighted by what it found last time. A list that takes nothing out still comes round, later.
 */
export function pickSoldLists(plan: readonly MarketplaceSearch[], known: readonly SoldListState[], now: Date, max: number): MarketplaceSearch[] {
  const states = new Map(known.map(state => [state.id, state]));
  const due = (search: MarketplaceSearch): number => {
    const state = states.get(soldListId(search));
    if (!state) return Number.POSITIVE_INFINITY;
    const hours = (now.getTime() - Date.parse(state.readAt)) / 3_600_000;
    return Math.max(0, hours) * (1 + Math.min(state.hits, 20) / 5);
  };
  return plan
    .map((search, index) => ({ search, index, due: due(search) }))
    .sort((a, b) => (a.due === b.due ? a.index - b.index : b.due > a.due ? 1 : -1))
    .slice(0, max)
    .map(({ search }) => search);
}

/**
 * The state after a run: `reads` holds the lists that loaded, found something or not, so a word nobody
 * sells waits its turn like the rest. A list the clock cut or that failed keeps its place.
 */
export function nextSoldStates(
  plan: readonly MarketplaceSearch[],
  known: readonly SoldListState[],
  reads: ReadonlyArray<{ id: string; hits: number }>,
  at: string,
): SoldListState[] {
  const states = new Map(known.map(state => [state.id, state]));
  for (const { id, hits } of reads) states.set(id, { id, readAt: at, hits });
  // A list that left the plan is forgotten.
  const current = new Set(plan.map(soldListId));
  return [...states.values()].filter(state => current.has(state.id));
}
