// Which adverts are one home. Pure.
//
// Two facts say so: the directory gathers them under one page, or the same advert is on two portals
// (`copies`). A building publishes several equal units, and then the copies cannot be told apart: as
// many homes as adverts the portal with most of them has. The first of each portal are one home, the
// second another, and so on, so a copy on one more portal never makes five flats into one.
import type { PanelRow } from "./types";

type Advert = Pick<PanelRow, "id" | "source" | "page" | "operation" | "copies">;

/** The home of each advert: a name good for one run, the smallest id of its adverts. */
export function homesOf(rows: readonly Advert[]): Map<string, string> {
  const known = new Set(rows.map(row => row.id)), above = new Map<string, string>();
  const rootOf = (id: string): string => {
    let root = id;
    for (let next = above.get(root); next; next = above.get(root)) root = next;
    if (root !== id) above.set(id, root);
    return root;
  };
  const join = (a: string, b: string): void => {
    const [first, second] = [rootOf(a), rootOf(b)].sort() as [string, string];
    if (first !== second) above.set(second, first);
  };

  const groups = new Map<string, Advert[]>(), of = new Map<string, string>(), byId = new Map(rows.map(row => [row.id, row]));
  for (const row of rows) {
    if (of.has(row.id) || !row.copies.length) continue;
    // `copies` leaves out the adverts of the same portal: the ones of a copy bring them.
    const ids = [...new Set([row.id, ...row.copies, ...row.copies.flatMap(id => byId.get(id)?.copies ?? [])])].filter(id => known.has(id)).sort();
    for (const id of ids) of.set(id, row.id);
    groups.set(row.id, ids.map(id => byId.get(id)!));
  }
  for (const group of groups.values()) {
    const taken = new Map<string, number>(), units: string[] = [];
    for (const { id, source } of group) {
      const unit = taken.get(source) ?? 0;
      taken.set(source, unit + 1);
      if (units[unit]) join(units[unit]!, id);
      else units[unit] = id;
    }
  }
  const pages = new Map<string, string>();
  for (const { id, operation, page } of rows) {
    const key = `${operation}|${page}`, first = pages.get(key);
    if (first) join(first, id);
    else pages.set(key, id);
  }
  return new Map(rows.map(({ id }) => [id, rootOf(id)]));
}
