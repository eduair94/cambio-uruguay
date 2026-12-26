import { flatten } from "../rentals/normalize";
import type { LandGeo, LandRow } from "./types";

/** Letters and figures only: the portals write "Dr. Francisco Soca" and "Gerona (Km 110)", and a title writes them otherwise. */
const words = (value: string): string => flatten(value).replace(/[^a-z0-9]+/g, " ").trim();
const slug = (value: string): string => words(value).replace(/ /g, "-");
export const zoneKey = (department: string, place: string): string | null => (words(place) ? `${slug(department)}/${slug(place)}` : null);

/** Adverts on one exact point from which it marks a neighbourhood or a development, not a plot. */
export const SHARED_POINT = 4;
const pointKey = (geo: LandGeo): string => `${geo.lat.toFixed(5)},${geo.lng.toFixed(5)}`;

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b), middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};

/**
 * Settles where each row is, in place: the containing zone Casasweb does not name (learned from the
 * adverts that name both), the zone key, and which points several plots share.
 */
export function placeRows(rows: LandRow[]): void {
  const parents = new Map<string, Map<string, number>>(), points = new Map<string, Set<string>>();
  for (const row of rows) {
    const key = zoneKey(row.department, row.place);
    if (key && row.source === "infocasas") {
      const names = parents.get(key) ?? new Map<string, number>();
      names.set(row.within, (names.get(row.within) ?? 0) + 1);
      parents.set(key, names);
    }
    if (row.geo) {
      const at = points.get(pointKey(row.geo)) ?? new Set<string>();
      // The same land published twice on its own point is still one land.
      at.add(`${row.area?.m2 ?? ""}|${row.price.usd}`);
      points.set(pointKey(row.geo), at);
    }
  }
  for (const row of rows) {
    row.zone = zoneKey(row.department, row.place);
    if (row.zone && !row.within) row.within = [...(parents.get(row.zone) ?? [])].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
    if (flatten(row.within) === flatten(row.place)) row.within = "";
    row.zones = [...new Set([row.zone, zoneKey(row.department, row.within)].filter(key => key !== null))];
    if (row.geo && points.get(pointKey(row.geo))!.size >= SHARED_POINT) row.geo.precision = "shared";
  }
}

/** Names too common in a title to say where the land is, besides each department's own. */
const GENERIC = new Set(["centro", "golf", "pinares", "cantegril", "punta del este", "la paz", "sauce", "el bosque", "las flores", "playa grande", "playa hermosa",
  "la sierra", "belvedere", "la union", "union", "la aguada", "aguada", "la floresta"]);
/** "A 8 km de San Carlos" says where the land is not. */
const NEAR = /\b(?:cerca|proxim[oa]|camino|ruta|entorno|hacia|rumbo|entrada|minutos?|min|km|kms|kilometros|norte|puente|vista|entre)\b[a-z0-9 ]{0,16}$/;

/**
 * Marks, in place, the adverts whose title names another place ("Barra de Portezuelo" filed under
 * Punta Negra): the seller picked the wrong one from the portal's list, and comparing it with that
 * list's neighbours would make a bargain out of a typo.
 */
export function markTitlePlaces(rows: LandRow[]): void {
  const names = new Map<string, Map<string, { label: string; parents: Set<string> }>>();
  for (const row of rows) {
    if (!row.place) continue;
    const department = names.get(row.department) ?? new Map<string, { label: string; parents: Set<string> }>(), name = words(row.place);
    names.set(row.department, department);
    if (name.length < 6 || GENERIC.has(name) || name === words(row.department)) continue;
    const known = department.get(name) ?? { label: row.place, parents: new Set<string>() };
    if (row.within) known.parents.add(words(row.within));
    department.set(name, known);
  }
  const patterns = new Map([...names].filter(([, places]) => places.size).map(([department, places]) =>
    [department, new RegExp(`\\b(?:${[...places.keys()].sort((a, b) => b.length - a.length).join("|")})\\b`, "g")]));
  for (const row of rows) {
    const pattern = patterns.get(row.department);
    if (!pattern || !row.place) continue;
    const place = words(row.place), within = words(row.within), title = words(row.title);
    const named = [...title.matchAll(pattern)];
    const near = (name: string) => {
      const { parents } = names.get(row.department)!.get(name)!;
      return name === place || name === within || parents.has(place) || (within !== "" && parents.has(within)) || place.includes(name) || name.includes(place);
    };
    if (named.some(match => near(match[0]))) continue;
    const other = named.find(match => !NEAR.test(title.slice(0, match.index)));
    if (other) row.titlePlace = names.get(row.department)!.get(other[0])!.label;
  }
}

export interface LandAnchor extends LandGeo {
  key: string;
  department: string;
  place: string;
  within: string;
}

/**
 * Where the map draws a zone whose adverts publish no point: the middle of the adverts that do. A
 * zone none of whose adverts has a point takes the one that contains it, and otherwise has no marker.
 */
export function zoneAnchors(rows: readonly LandRow[]): Map<string, LandAnchor> {
  const groups = new Map<string, { row: LandRow; own: LandGeo[]; shared: LandGeo[] }>();
  const add = (key: string, row: LandRow) => {
    const group = groups.get(key) ?? { row, own: [], shared: [] };
    if (row.geo) (row.geo.precision === "approximate" ? group.own : group.shared).push(row.geo);
    groups.set(key, group);
  };
  for (const row of rows) {
    if (row.zone) add(row.zone, row);
    const parent = zoneKey(row.department, row.within);
    if (parent) add(parent, { ...row, place: row.within, within: "" });
  }
  const anchors = new Map<string, LandAnchor>();
  const set = (key: string, row: LandRow, points: readonly LandGeo[]) => anchors.set(key, {
    key, department: row.department, place: row.place, within: row.within,
    lat: Number(median(points.map(point => point.lat)).toFixed(5)), lng: Number(median(points.map(point => point.lng)).toFixed(5)),
  });
  for (const [key, { row, own, shared }] of groups) {
    if (own.length >= 3) set(key, row, own);
    else if (own.length + shared.length) set(key, row, [...own, ...shared]);
  }
  for (const [key, { row }] of groups) {
    const parent = anchors.get(zoneKey(row.department, row.within) ?? "");
    if (!anchors.has(key) && parent) set(key, row, [parent]);
  }
  return anchors;
}
