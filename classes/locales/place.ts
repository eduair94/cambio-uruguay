// In which of the compared zones (62 barrios and the towns of 5.000 people) a shop is.
import { nearby, type Point } from "../negocios/nichos/near";
import type { PopulationCell, PopulationUnit } from "../negocios/nichos/population";
import { isBarrio, zoneOf } from "../negocios/nichos/zones";
import { areaLocator } from "../propertyzones/geo";
import { loadOfficialPropertyZoneGeometry } from "../propertyzones/sources/geometry";
import { flatten } from "../rentals/normalize";

/** Further than this from where anybody lives it is on a road, and of no town. */
const TOWN_KM = 0.6;
/** Portals call barrios by names the INE does not use: one is learnt with this many adverts and this share in one barrio. */
const ALIAS_MIN = 5, ALIAS_SHARE = 0.6;

export interface PlacedAdvert {
  department: string;
  name: string | null;
  point: Point | null;
  /** `mvd:<barrio>`, when somebody already placed it. */
  official?: string | null;
}

export function shopLocator({ units, cells }: { units: readonly PopulationUnit[]; cells: readonly PopulationCell[] }, taught: readonly PlacedAdvert[]): (advert: PlacedAdvert) => string | null {
  const zones = units.map(zoneOf);
  const byBarrio = new Map(units.flatMap(({ code }, i) => (isBarrio(code) ? [[String(Number(code.slice(1))), zones[i]!.id] as const] : [])));
  const nameKey = (department: string, name: string): string => `${department}|${flatten(name)}`;
  const byName = new Map(zones.flatMap((zone) => (zone ? [[nameKey(zone.department, zone.name), zone.id] as const] : [])));
  const inland = nearby(cells.filter((cell) => !isBarrio(units[cell.unit]!.code)));
  const barrioAt = areaLocator(loadOfficialPropertyZoneGeometry().zones.map(({ officialCode, geometry }) => ({ id: String(Number(officialCode)), geometry })));

  const official = (advert: PlacedAdvert): string | undefined => byBarrio.get(/^mvd:(\d+)$/.exec(advert.official ?? "")?.[1] ?? "");
  const placed = (advert: PlacedAdvert): string | null | undefined => {
    const known = official(advert);
    if (known || !advert.point) return known;
    if (advert.department === "Montevideo") return byBarrio.get(barrioAt(advert.point.lng, advert.point.lat) ?? "");
    const unit = inland.nearest(advert.point, TOWN_KM)?.item.unit;
    return unit === undefined ? undefined : zones[unit]?.id ?? null;
  };

  const votes = new Map<string, Map<string, number>>();
  for (const advert of taught) {
    const zone = advert.name && advert.department === "Montevideo" ? official(advert) : undefined;
    if (!zone) continue;
    const key = nameKey(advert.department, advert.name!), of = votes.get(key) ?? new Map<string, number>();
    of.set(zone, (of.get(zone) ?? 0) + 1);
    votes.set(key, of);
  }
  for (const [name, of] of votes) {
    const all = [...of.values()].reduce((sum, count) => sum + count, 0), [zone, count] = [...of].sort((a, b) => b[1] - a[1])[0]!;
    if (!byName.has(name) && all >= ALIAS_MIN && count >= all * ALIAS_SHARE) byName.set(name, zone);
  }
  // A point in a village that is not compared is an answer: its name would send it to the nearest big town.
  return (advert) => {
    const zone = placed(advert);
    return zone === undefined ? (advert.name && byName.get(nameKey(advert.department, advert.name))) || null : zone;
  };
}
