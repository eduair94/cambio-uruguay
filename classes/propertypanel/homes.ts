// Which adverts are one home. Pure.
//
// The directory says it first: the adverts it gathers under one page are one home. Then the same advert
// on two portals (`copies`) joins what the directory kept apart. A building publishes several equal
// units, and their copies cannot be told apart, so two homes that already share a portal are never
// joined: five flats stay five whichever portal has a copy. The copies of one agency go together before
// anybody else's, or two agencies with the same flat would each count it twice.
import type { PanelRow } from "./types";

type Advert = Pick<PanelRow, "id" | "source" | "page" | "operation" | "copies" | "agencyId">;
interface Home {
  adverts: Advert[];
  portals: Set<string>;
  agencies: Set<string>;
}

/** The home of each advert: a name good for one run, the smallest id of its adverts. */
export function homesOf(rows: readonly Advert[]): Map<string, string> {
  const byId = new Map(rows.map(row => [row.id, row])), pages = new Map<string, Home>(), homes = new Map<string, Home>();
  const add = (home: Home, advert: Advert): void => {
    home.adverts.push(advert);
    home.portals.add(advert.source);
    if (advert.agencyId) home.agencies.add(advert.agencyId);
    homes.set(advert.id, home);
  };
  for (const row of rows) {
    const key = `${row.operation}|${row.page}`, home = pages.get(key) ?? { adverts: [], portals: new Set(), agencies: new Set() };
    pages.set(key, home);
    add(home, row);
  }
  const apart = (a: Home, b: Home): boolean => ![...b.portals].some(portal => a.portals.has(portal));
  const sameAgency = (a: Home, b: Home): boolean => [...b.agencies].some(agency => a.agencies.has(agency));

  const seen = new Set<string>();
  for (const row of rows) {
    if (seen.has(row.id) || !row.copies.length) continue;
    // `copies` leaves out the adverts of the same portal: the ones of a copy bring them.
    const ids = [...new Set([row.id, ...row.copies, ...row.copies.flatMap(id => byId.get(id)?.copies ?? [])])].filter(id => byId.has(id)).sort();
    for (const id of ids) seen.add(id);
    for (const together of [(a: Home, b: Home) => apart(a, b) && sameAgency(a, b), apart]) {
      const kept: Home[] = [];
      for (const home of new Set(ids.map(id => homes.get(id)!))) {
        const into = kept.find(other => together(other, home));
        if (into) for (const advert of home.adverts) add(into, advert);
        else kept.push(home);
      }
    }
  }
  return new Map([...new Set(homes.values())].flatMap(({ adverts }) => {
    const name = adverts.map(({ id }) => id).sort()[0]!;
    return adverts.map(({ id }) => [id, name] as const);
  }));
}
