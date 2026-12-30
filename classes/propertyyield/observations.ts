// What an advert tells the asking-price model (askingModel.ts): the home, its price and where it counts.
//
// Pure, and one place on purpose: the yield of a sale (estimate.ts) and the owners' panel
// (classes/propertypanel/) estimate from these same observations, or two pages would give two prices
// for one home.
import { flatten } from "../rentals/normalize";
import type { OpportunityListing } from "../propertyopportunities/types";
import type { PublicSaleListing } from "../propertysales/types";
import { DIVERSE_DEPARTMENTS, saysBrandNew, saysFurnished, saysGarage, type AskingObservation, type HomeFeatures } from "./askingModel";
import type { SeasonalRentalListing, YieldScope } from "./types";

const DAY = 86_400_000;
export const OBSERVATION_POLICY = Object.freeze({
  /** Asking rents move slowly; a month of adverts gives cohorts their size without mixing seasons. */
  rentFreshDays: 30,
  /** Weekly reader; a summer's prices are set once, so six weeks tolerate failed or capped runs. */
  seasonalFreshDays: 45,
  /** A zone with this many fresh temporary-rental adverts has a summer market: there only adverts that say "anual" count as year-round. */
  seasonalZoneAdverts: 5,
  /** 5 means "5 or more": large houses are few, and their rent scales by land, not by rooms. */
  bedroomsCap: 5,
});

export const fresh = (iso: string, now: number, days: number): boolean => {
  const at = Date.parse(iso);
  return Number.isFinite(at) && at <= now + 60_000 && at >= now - days * DAY;
};

// What a rental advert says about its own term. Measured 2026-12-06 on Punta del Este apartments:
// adverts that name the season ask 2-3x the ones that say "anual", and the ones that say nothing mix
// both, because on the coast a "rent" listed in December is usually a summer month. Words that
// appear in building copy ("disfrutar todo el año", "seguridad permanente", "jardín de invierno")
// are left out on purpose: they matched luxury summer adverts.
const SEASON_TERM = /temporad|temporal|quincena|\benero\b|\bfebrero\b|verano|r[eé]veill|carnaval|semana de turismo|por d[ií]a|diari[oa]s?\b|por semana|semanal|por noche/i;
const ANNUAL_TERM = /\banual|alquil\w* todo el a[ñn]o|a[ñn]o entero|invernal|largo plazo|\banda\b|\bcgn\b|contadur[ií]a|porto seguro|\bsura\b|vivienda permanente/i;
export type RentalTerm = "season" | "annual" | "both" | "none";
export function rentalTerm(text: string): RentalTerm {
  const season = SEASON_TERM.test(text), annual = ANNUAL_TERM.test(text);
  return season ? (annual ? "both" : "season") : annual ? "annual" : "none";
}

export function zoneKeys(department: string, locality: string, neighborhood: string): Partial<Record<YieldScope, string>> {
  const dept = flatten(department);
  if (!dept) return {};
  const keys: Partial<Record<YieldScope, string>> = {};
  if (flatten(neighborhood)) keys.barrio = `b|${dept}|${flatten(neighborhood)}`;
  if (flatten(locality) && flatten(locality) !== dept) keys.localidad = `l|${dept}|${flatten(locality)}`;
  if (!DIVERSE_DEPARTMENTS.has(dept)) keys.departamento = `d|${dept}`;
  return keys;
}

export const bedroomsKey = (bedrooms: number | null): number | null =>
  bedrooms === null || !Number.isInteger(bedrooms) || bedrooms < 0 ? null : Math.min(bedrooms, OBSERVATION_POLICY.bedroomsCap);

export function saleUsd(price: PublicSaleListing["price"], usdUyu: number): number | null {
  if (!price || !(price.amount > 0)) return null;
  if (price.currency === "USD") return price.amount;
  return usdUyu > 0 ? price.amount / usdUyu : null;
}

export function saleArea(row: Pick<PublicSaleListing, "areas" | "propertyType">): number | null {
  const area = row.areas?.built ?? (row.propertyType === "apartamento" ? row.areas?.total : null) ?? null;
  return area !== null && area >= 15 && area <= 2000 ? area : null;
}

/** The home of a sale advert as the asking model reads it. */
export function saleFeatures(row: PublicSaleListing, bedrooms: number): HomeFeatures {
  const text = `${row.title} ${row.description}`;
  return {
    department: row.department, locality: row.locality, neighborhood: row.neighborhood, propertyType: row.propertyType,
    bedrooms, bathrooms: row.bathrooms,
    // For a house the unlabelled surface may be the plot; for a flat it is the flat.
    areaM2: saleArea(row) ?? (row.propertyType === "apartamento" ? row.areas?.reported ?? null : null),
    // Sold apart, it is not part of what this price buys.
    garage: !row.conditions?.includes("optional_parking") && ((row.parkingSpaces ?? 0) > 0 || saysGarage(text)),
    furnished: false, brandNew: saysBrandNew(text), point: row.geo ? { lat: row.geo.lat, lng: row.geo.lng } : null,
  };
}

/** Homes to live in now: one not built, rented out or to renovate asks another price. */
export const isFinishedHome = (row: Pick<PublicSaleListing, "conditions">): boolean =>
  !row.conditions?.some(condition => condition === "project" || condition === "occupied" || condition === "needs_renovation");

/** Zones with a summer market, counted over every temporary advert of any type or size. */
export function summerZones(seasonal: readonly SeasonalRentalListing[], now: number): Map<string, number> {
  const counts = new Map<string, number>();
  for (const row of seasonal) {
    if (!fresh(row.lastSeen, now, OBSERVATION_POLICY.seasonalFreshDays)) continue;
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    for (const zone of [zones.barrio, zones.localidad]) if (zone) counts.set(zone, (counts.get(zone) || 0) + 1);
  }
  return counts;
}

/** The home of a rental advert as the asking model reads it. */
export function rentFeatures(row: OpportunityListing, bedrooms: number): HomeFeatures {
  const text = `${row.title} ${row.description}`;
  return {
    department: row.department, locality: row.locality, neighborhood: row.neighborhood, propertyType: row.propertyType,
    bedrooms, bathrooms: row.bathrooms, areaM2: row.area?.value ?? null,
    garage: (row.parkingSpaces ?? 0) > 0 || saysGarage(text), furnished: row.furnished === true || saysFurnished(text),
    brandNew: saysBrandNew(text), point: row.geo ? { lat: row.geo.lat, lng: row.geo.lng } : null,
  };
}

/** Year-round rentals, one per rental property: the same flat listed by three portals is one observation. */
export function rentObservations(
  rentals: readonly OpportunityListing[], summer: ReadonlyMap<string, number>, now: number, usdUyu: number,
): AskingObservation[] {
  const latest = new Map<string, OpportunityListing>();
  for (const row of rentals) {
    if (row.operation !== "rent" || !fresh(row.lastSeen, now, OBSERVATION_POLICY.rentFreshDays)) continue;
    const id = row.propertyKey || row.id;
    const previous = latest.get(id);
    if (!previous || previous.lastSeen < row.lastSeen) latest.set(id, row);
  }
  return [...latest].flatMap(([id, row]) => {
    const bedrooms = bedroomsKey(row.bedrooms);
    if (bedrooms === null || !(row.price.amount > 0)) return [];
    const term = rentalTerm(`${row.title} ${row.description}`);
    if (term === "season") return [];
    const scopes: Partial<Record<YieldScope, string>> = {};
    for (const [scope, zone] of Object.entries(zoneKeys(row.department, row.locality, row.neighborhood)) as [YieldScope, string][]) {
      if (term !== "annual" && (summer.get(zone) || 0) >= OBSERVATION_POLICY.seasonalZoneAdverts) continue;
      scopes[scope] = zone;
    }
    if (!Object.keys(scopes).length) return [];
    return [{
      ...rentFeatures(row, bedrooms), id, seller: row.sellerName, scopes,
      askUsd: row.price.currency === "USD" ? row.price.amount : row.price.amount / usdUyu,
    }];
  });
}

export function saleObservations(sales: readonly PublicSaleListing[], usdUyu: number): AskingObservation[] {
  return sales.flatMap(row => {
    const bedrooms = bedroomsKey(row.bedrooms), askUsd = saleUsd(row.price, usdUyu);
    if (bedrooms === null || askUsd === null || !isFinishedHome(row)) return [];
    return [{ ...saleFeatures(row, bedrooms), id: row.key, seller: row.sellerName, askUsd,
      scopes: zoneKeys(row.department, row.locality, row.neighborhood) }];
  });
}
