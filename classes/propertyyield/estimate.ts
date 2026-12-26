// Estimated rent and gross yield of each sale advert, from what comparable homes ASK.
//
// Pure. The job (sync_property_opportunities.ts) hands it the rental universe the opportunity engine
// already reads, the temporary-rental adverts of sync_seasonal_rentals.ts and the public sale rows,
// and writes the result into each sale row and into one snapshot. Rules, all measurable:
//   * a cohort is fixed BEFORE looking at prices: same department, zone, housing type and bedrooms;
//     the zone is the advert's neighbourhood, else its locality, else (small departments only) the
//     department. No cohort reaches across types or bedroom counts.
//   * asking rents, not signed contracts, and gross figures: costs, vacancy and taxes are the
//     reader's to add in the ficha calculator (app/utils/propertyRentability.ts), with the advert's
//     own common expenses filled in.
//   * an estimate outside 1–20 % gross a year (or 0,5–15 % for one January) says the cohort does
//     not describe that advert (a lot priced as a house, a rent typed in pesos) and is withheld.
//   * the summer and the year are separate estimates and are never added together.
import { flatten } from "../rentals/normalize";
import type { OpportunityListing } from "../propertyopportunities/types";
import type { PublicSaleListing } from "../propertysales/types";
import { februaryOf, januaryOf } from "./seasonalSource";
import type {
  AnnualRentEstimate, AnnualZoneRow, HousingType, PropertyYieldSnapshot, SaleRentability, SeasonRentEstimate,
  SeasonZoneRow, SeasonalRentalListing, YieldScope, YieldValidationRow,
} from "./types";

export const YIELD_POLICY = Object.freeze({
  /** Asking rents move slowly; a month of adverts gives cohorts their size without mixing seasons. */
  rentFreshDays: 30,
  /** Weekly reader; a summer's prices are set once, so six weeks tolerate failed or capped runs. */
  seasonalFreshDays: 45,
  minimumAnnual: { barrio: 6, localidad: 8, departamento: 10 } as Record<YieldScope, number>,
  minimumAnnualSellers: 3,
  minimumSeason: { barrio: 5, localidad: 8, departamento: Infinity } as Record<YieldScope, number>,
  minimumSeasonSellers: 2,
  minimumSaleCohort: 8,
  /** A zone with this many fresh temporary-rental adverts has a summer market: there only adverts that say "anual" count as year-round. */
  seasonalZoneAdverts: 5,
  /**
   * Below/above this the cohort does not describe the advert. Percent. Measured 2026-12-06 on the
   * first published run: zone medians span 2.5–12 % gross and 1.7–7.8 % a January, while the adverts
   * the "highest yield" sort put first at 1–20 % were a 349 m² house compared with flats, a 50 m² unit
   * in the wrong neighbourhood and a home to renovate.
   */
  grossBand: [1, 12] as const,
  januaryBand: [0.5, 10] as const,
  /** 5 means "5 or more": large houses are few, and their rent scales by land, not by rooms. */
  bedroomsCap: 5,
  /** Values beyond q25/3 … q75×3 of their own cohort are typos (pesos as dollars, a day as a month). */
  bandFactor: 3,
});

/** Departments too varied to be one zone: there the department never stands in for a neighbourhood. */
const DIVERSE_DEPARTMENTS = new Set(["montevideo", "maldonado", "canelones", "rocha", "colonia"]);
const DAY = 86_400_000;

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

export const round = (value: number, digits = 0): number => Number(value.toFixed(digits));

export function quantile(sorted: readonly number[], p: number): number {
  if (!sorted.length) return NaN;
  const index = (sorted.length - 1) * p;
  const low = Math.floor(index), high = Math.ceil(index);
  return sorted[low]! + (sorted[high]! - sorted[low]!) * (index - low);
}

/** Drops values beyond the cohort's own band, then returns them sorted. */
export function banded(values: readonly number[]): number[] {
  const sorted = values.filter(value => Number.isFinite(value) && value > 0).sort((a, b) => a - b);
  if (sorted.length < 4) return sorted;
  const low = quantile(sorted, 0.25) / YIELD_POLICY.bandFactor, high = quantile(sorted, 0.75) * YIELD_POLICY.bandFactor;
  return sorted.filter(value => value >= low && value <= high);
}

function zoneKeys(department: string, locality: string, neighborhood: string): Partial<Record<YieldScope, string>> {
  const dept = flatten(department);
  if (!dept) return {};
  const keys: Partial<Record<YieldScope, string>> = {};
  if (flatten(neighborhood)) keys.barrio = `b|${dept}|${flatten(neighborhood)}`;
  if (flatten(locality) && flatten(locality) !== dept) keys.localidad = `l|${dept}|${flatten(locality)}`;
  if (!DIVERSE_DEPARTMENTS.has(dept)) keys.departamento = `d|${dept}`;
  return keys;
}

const bedroomsKey = (bedrooms: number | null): number | null =>
  bedrooms === null || !Number.isInteger(bedrooms) || bedrooms < 0 ? null : Math.min(bedrooms, YIELD_POLICY.bedroomsCap);

const cohortKey = (zone: string, type: HousingType, bedrooms: number) => `${zone}|${type}|${bedrooms}`;

interface RentPoint { monthlyUsd: number; perM2: number | null; seller: string }
interface SeasonPoint { january: number; february: number | null; reveillon: number | null; seller: string }
interface SalePoint { priceUsd: number; clean: boolean; builtM2: number | null }

function push<T>(map: Map<string, T[]>, key: string, value: T): void {
  const list = map.get(key);
  if (list) list.push(value); else map.set(key, [value]);
}

function sellers(points: readonly { seller: string }[]): number {
  // An advert without a named publisher counts as its own publisher: unknown is not "the same".
  const named = new Set<string>();
  let anonymous = 0;
  for (const point of points) {
    const name = flatten(point.seller);
    if (!name || name === "mercado libre" || name === "facebook") anonymous++;
    else named.add(name);
  }
  return named.size + anonymous;
}

export function saleUsd(price: PublicSaleListing["price"], usdUyu: number): number | null {
  if (!price || !(price.amount > 0)) return null;
  if (price.currency === "USD") return price.amount;
  return usdUyu > 0 ? price.amount / usdUyu : null;
}

function saleArea(row: Pick<PublicSaleListing, "areas" | "propertyType">): number | null {
  const area = row.areas?.built ?? (row.propertyType === "apartamento" ? row.areas?.total : null) ?? null;
  return area !== null && area >= 15 && area <= 2000 ? area : null;
}

function rentArea(row: OpportunityListing): number | null {
  if (!row.area || row.area.basis === "reported") return null;
  return row.area.value >= 15 && row.area.value <= 2000 ? row.area.value : null;
}

const fresh = (iso: string, now: number, days: number): boolean => {
  const at = Date.parse(iso);
  return Number.isFinite(at) && at <= now + 60_000 && at >= now - days * DAY;
};

export interface YieldModelInput {
  rentals: readonly OpportunityListing[];
  seasonal: readonly SeasonalRentalListing[];
  sales: readonly PublicSaleListing[];
  now: string;
  usdUyu: number;
}

/** What the finished homes of one neighbourhood sell and rent for, with no advert in the middle. */
export interface HomeMarket {
  sale: { medianUsd: number; medianBuiltM2: number; n: number };
  annual: Pick<AnnualRentEstimate, "rentUsd" | "q25Usd" | "q75Usd" | "n" | "summerMarket"> | null;
  season: Pick<SeasonRentEstimate, "januaryUsd" | "q25Usd" | "q75Usd" | "n"> | null;
}

export interface YieldModel {
  rentabilityOf(sale: PublicSaleListing): SaleRentability | null;
  /** Homes of that exact neighbourhood, type and bedrooms; `null` without enough homes on sale. */
  homesIn(department: string, neighborhood: string, propertyType: HousingType, bedrooms: number): HomeMarket | null;
  snapshot(seasonalReadAt: string | null): PropertyYieldSnapshot;
}

export function buildYieldModel(input: YieldModelInput): YieldModel {
  const now = Date.parse(input.now);
  if (!Number.isFinite(now) || !(input.usdUyu > 0)) throw new Error("Invalid yield clock or currency reference");
  const rent = new Map<string, RentPoint[]>();
  const season = new Map<string, SeasonPoint[]>();
  const sale = new Map<string, SalePoint[]>();
  const zoneLabel = new Map<string, { department: string; locality: string; neighborhood: string }>();

  // One rental advert per rental property: the same flat listed by three portals is one observation.
  const latest = new Map<string, OpportunityListing>();
  for (const row of input.rentals) {
    if (row.operation !== "rent" || !fresh(row.lastSeen, now, YIELD_POLICY.rentFreshDays)) continue;
    const id = row.propertyKey || row.id;
    const previous = latest.get(id);
    if (!previous || previous.lastSeen < row.lastSeen) latest.set(id, row);
  }
  // Zones with a summer market, counted over every temporary advert of any type or size.
  const summerZones = new Map<string, number>();
  let seasonalRentals = 0;
  for (const row of input.seasonal) {
    if (!fresh(row.lastSeen, now, YIELD_POLICY.seasonalFreshDays)) continue;
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    for (const zone of [zones.barrio, zones.localidad]) if (zone) summerZones.set(zone, (summerZones.get(zone) || 0) + 1);
    const bedrooms = bedroomsKey(row.bedrooms), january = januaryOf(row.seasons);
    if (bedrooms === null || january === null) continue;
    const point = { january, february: februaryOf(row.seasons),
      reveillon: row.seasons.find(item => item.key === "reveillon")?.usd ?? null, seller: row.sellerName };
    for (const scope of ["barrio", "localidad"] as const) {
      if (zones[scope]) push(season, cohortKey(zones[scope]!, row.propertyType, bedrooms), point);
    }
    seasonalRentals++;
  }

  let annualRentals = 0;
  for (const row of latest.values()) {
    const bedrooms = bedroomsKey(row.bedrooms);
    if (bedrooms === null || !(row.price.amount > 0)) continue;
    const term = rentalTerm(`${row.title} ${row.description}`);
    if (term === "season") continue;
    const monthlyUsd = row.price.currency === "USD" ? row.price.amount : row.price.amount / input.usdUyu;
    const area = rentArea(row);
    const point = { monthlyUsd, perM2: area ? monthlyUsd / area : null, seller: row.sellerName };
    let used = false;
    for (const zone of Object.values(zoneKeys(row.department, row.locality, row.neighborhood))) {
      if (term !== "annual" && (summerZones.get(zone!) || 0) >= YIELD_POLICY.seasonalZoneAdverts) continue;
      push(rent, cohortKey(zone!, row.propertyType, bedrooms), point); used = true;
    }
    if (used) annualRentals++;
  }

  for (const row of input.sales) {
    const bedrooms = bedroomsKey(row.bedrooms), priceUsd = saleUsd(row.price, input.usdUyu);
    if (bedrooms === null || priceUsd === null) continue;
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    const clean = !row.conditions?.some(condition => condition === "project" || condition === "occupied" || condition === "needs_renovation");
    const builtM2 = saleArea(row);
    for (const zone of Object.values(zones)) push(sale, cohortKey(zone!, row.propertyType, bedrooms), { priceUsd, clean, builtM2 });
    if (zones.barrio && !zoneLabel.has(zones.barrio)) {
      zoneLabel.set(zones.barrio, { department: row.department, locality: row.locality, neighborhood: row.neighborhood });
    }
  }

  const annualCache = new Map<string, { values: number[]; perM2: number[]; n: number } | null>();
  const annualCohort = (key: string, scope: YieldScope) => {
    if (annualCache.has(key)) return annualCache.get(key)!;
    const points = rent.get(key) || [];
    const values = banded(points.map(point => point.monthlyUsd));
    const ok = values.length >= YIELD_POLICY.minimumAnnual[scope] && sellers(points) >= YIELD_POLICY.minimumAnnualSellers;
    const low = values[0] ?? 0, high = values.at(-1) ?? 0;
    const perM2 = points.filter(point => point.perM2 !== null && point.monthlyUsd >= low && point.monthlyUsd <= high)
      .map(point => point.perM2!).sort((a, b) => a - b);
    const result = ok ? { values, perM2, n: values.length } : null;
    annualCache.set(key, result);
    return result;
  };
  const seasonCache = new Map<string, { january: number[]; february: number[]; reveillon: number[] } | null>();
  const seasonCohort = (key: string, scope: YieldScope) => {
    if (seasonCache.has(key)) return seasonCache.get(key)!;
    const points = season.get(key) || [];
    const january = banded(points.map(point => point.january));
    const ok = january.length >= YIELD_POLICY.minimumSeason[scope] && sellers(points) >= YIELD_POLICY.minimumSeasonSellers;
    const result = ok ? {
      january,
      february: banded(points.map(point => point.february).filter((value): value is number => value !== null)),
      reveillon: banded(points.map(point => point.reveillon).filter((value): value is number => value !== null)),
    } : null;
    seasonCache.set(key, result);
    return result;
  };
  const saleCache = new Map<string, number[] | null>();
  const saleCohort = (key: string) => {
    if (saleCache.has(key)) return saleCache.get(key)!;
    const values = banded((sale.get(key) || []).filter(point => point.clean).map(point => point.priceUsd));
    const result = values.length >= YIELD_POLICY.minimumSaleCohort ? values : null;
    saleCache.set(key, result);
    return result;
  };

  const isSummerMarket = (zones: Partial<Record<YieldScope, string>>): boolean =>
    Object.values(zones).some(zone => (summerZones.get(zone!) || 0) >= YIELD_POLICY.seasonalZoneAdverts);

  const annualOf = (row: PublicSaleListing, priceUsd: number, bedrooms: number): AnnualRentEstimate | null => {
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    for (const scope of ["barrio", "localidad", "departamento"] as const) {
      if (!zones[scope]) continue;
      const cohort = annualCohort(cohortKey(zones[scope]!, row.propertyType, bedrooms), scope);
      if (!cohort) continue;
      const q25 = quantile(cohort.values, 0.25), median = quantile(cohort.values, 0.5), q75 = quantile(cohort.values, 0.75);
      const area = saleArea(row);
      let rentUsd = median, sizeAdjusted = false;
      if (area && cohort.perM2.length >= YIELD_POLICY.minimumAnnual[scope]) {
        // A size correction, kept inside the cohort's own central range: a 300 m² penthouse is not
        // allowed to "earn" a rent no comparable home asks.
        rentUsd = Math.min(q75, Math.max(q25, quantile(cohort.perM2, 0.5) * area));
        sizeAdjusted = true;
      }
      const grossPct = 1200 * rentUsd / priceUsd;
      if (grossPct < YIELD_POLICY.grossBand[0] || grossPct > YIELD_POLICY.grossBand[1]) return null;
      return { rentUsd: round(rentUsd), q25Usd: round(q25), q75Usd: round(q75), n: cohort.n, scope, sizeAdjusted, summerMarket: isSummerMarket(zones), grossPct: round(grossPct, 2) };
    }
    return null;
  };

  const seasonOf = (row: PublicSaleListing, priceUsd: number, bedrooms: number): SeasonRentEstimate | null => {
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    for (const scope of ["barrio", "localidad"] as const) {
      if (!zones[scope]) continue;
      const cohort = seasonCohort(cohortKey(zones[scope]!, row.propertyType, bedrooms), scope);
      if (!cohort) continue;
      const januaryUsd = quantile(cohort.january, 0.5);
      const januaryPct = 100 * januaryUsd / priceUsd;
      if (januaryPct < YIELD_POLICY.januaryBand[0] || januaryPct > YIELD_POLICY.januaryBand[1]) return null;
      const median = (values: number[]) => values.length >= YIELD_POLICY.minimumSeason.barrio ? round(quantile(values, 0.5)) : null;
      return {
        januaryUsd: round(januaryUsd), q25Usd: round(quantile(cohort.january, 0.25)), q75Usd: round(quantile(cohort.january, 0.75)),
        n: cohort.january.length, scope, januaryPct: round(januaryPct, 2), januaries: round(priceUsd / januaryUsd, 1),
        februaryUsd: median(cohort.february), reveillonUsd: median(cohort.reveillon),
      };
    }
    return null;
  };

  const rentabilityOf = (row: PublicSaleListing): SaleRentability | null => {
    const bedrooms = bedroomsKey(row.bedrooms), priceUsd = saleUsd(row.price, input.usdUyu);
    if (bedrooms === null || priceUsd === null) return null;
    // What a finished home of the zone rents for does not describe one to renovate or not yet built.
    if (row.conditions?.some(condition => condition === "needs_renovation" || condition === "project")) return null;
    const annual = annualOf(row, priceUsd, bedrooms), seasonEstimate = seasonOf(row, priceUsd, bedrooms);
    if (!annual && !seasonEstimate) return null;
    let pricePosition: SaleRentability["pricePosition"] = null;
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    const zone = zones.barrio || zones.localidad || zones.departamento;
    const peers = zone ? saleCohort(cohortKey(zone, row.propertyType, bedrooms)) : null;
    if (peers) {
      if (priceUsd > quantile(peers, 0.9)) pricePosition = "premium";
      else if (priceUsd < quantile(peers, 0.1)) pricePosition = "below";
    }
    return { version: 1, priceUsd: round(priceUsd), usdUyu: input.usdUyu, annual, season: seasonEstimate, pricePosition };
  };

  const homesIn: YieldModel["homesIn"] = (department, neighborhood, propertyType, bedrooms) => {
    const zones = zoneKeys(department, "", neighborhood);
    if (!zones.barrio) return null;
    const key = cohortKey(zones.barrio, propertyType, bedrooms), prices = saleCohort(key);
    if (!prices) return null;
    const built = (sale.get(key) || []).filter(point => point.clean && point.builtM2 !== null && point.priceUsd >= prices[0]! && point.priceUsd <= prices.at(-1)!)
      .map(point => point.builtM2!).sort((a, b) => a - b);
    if (built.length < YIELD_POLICY.minimumSaleCohort) return null;
    const annual = annualCohort(key, "barrio"), summer = seasonCohort(key, "barrio");
    const at = (values: number[], p: number) => round(quantile(values, p));
    return {
      sale: { medianUsd: at(prices, 0.5), medianBuiltM2: at(built, 0.5), n: prices.length },
      annual: annual && { rentUsd: at(annual.values, 0.5), q25Usd: at(annual.values, 0.25), q75Usd: at(annual.values, 0.75), n: annual.n,
        summerMarket: isSummerMarket({ barrio: zones.barrio }) },
      season: summer && { januaryUsd: at(summer.january, 0.5), q25Usd: at(summer.january, 0.25), q75Usd: at(summer.january, 0.75), n: summer.january.length },
    };
  };

  const snapshot = (seasonalReadAt: string | null): PropertyYieldSnapshot => {
    const annualZones: AnnualZoneRow[] = [], seasonZones: SeasonZoneRow[] = [];
    for (const [key, points] of sale) {
      if (!key.startsWith("b|")) continue;
      const prices = saleCohort(key);
      if (!prices || !points.length) continue;
      const [kind, dept, nb, type, bedroomsText] = key.split("|");
      const label = zoneLabel.get(`${kind}|${dept}|${nb}`);
      if (!label) continue;
      const base = { ...label, propertyType: type as HousingType, bedrooms: Number(bedroomsText), saleN: prices.length,
        saleMedianUsd: round(quantile(prices, 0.5)) };
      const annual = annualCohort(key, "barrio");
      if (annual) {
        const rentMedianUsd = quantile(annual.values, 0.5);
        const grossPct = 1200 * rentMedianUsd / base.saleMedianUsd;
        if (grossPct >= YIELD_POLICY.grossBand[0] && grossPct <= YIELD_POLICY.grossBand[1]) {
          annualZones.push({ ...base, rentN: annual.n, rentMedianUsd: round(rentMedianUsd), grossPct: round(grossPct, 2) });
        }
      }
      const summer = seasonCohort(key, "barrio");
      if (summer) {
        const january = quantile(summer.january, 0.5), januaryPct = 100 * january / base.saleMedianUsd;
        if (januaryPct >= YIELD_POLICY.januaryBand[0] && januaryPct <= YIELD_POLICY.januaryBand[1]) {
          const median = (values: number[]) => values.length >= YIELD_POLICY.minimumSeason.barrio ? round(quantile(values, 0.5)) : null;
          seasonZones.push({ ...base, seasonN: summer.january.length, januaryMedianUsd: round(january),
            januaryPct: round(januaryPct, 2), januaries: round(base.saleMedianUsd / january, 1),
            februaryMedianUsd: median(summer.february), reveillonMedianUsd: median(summer.reveillon) });
        }
      }
    }
    annualZones.sort((a, b) => b.grossPct - a.grossPct || b.saleN - a.saleN);
    seasonZones.sort((a, b) => b.januaryPct - a.januaryPct || b.saleN - a.saleN);
    let withAnnual = 0, withSeason = 0;
    for (const row of input.sales) {
      const estimate = rentabilityOf(row);
      if (estimate?.annual) withAnnual++;
      if (estimate?.season) withSeason++;
    }
    return {
      key: "uy", version: 1, generatedAt: new Date(now).toISOString(), usdUyu: input.usdUyu, seasonalReadAt,
      inputs: { sales: input.sales.length, annualRentals, seasonalRentals },
      annualZones: annualZones.slice(0, 600), seasonZones: seasonZones.slice(0, 400),
      validation: validationRows(annualZones, seasonZones), coverage: { withAnnual, withSeason },
    };
  };

  return { rentabilityOf, homesIn, snapshot };
}

// ── The InfoCasas report, as El Observador published it ─────────────────────────────────────────
// "Informe revela cuántos eneros se necesita alquilar una propiedad en Punta del Este para recuperar
// su inversión", Café & Negocios, El Observador, December 2026. InfoCasas compared January asking
// rents against asking prices of the same type, zone and bedrooms, from Punta Ballena to José
// Ignacio, over more than 13.600 adverts. The figures below are the ones the article prints.
export const INFOCASAS_REPORT = Object.freeze({
  url: "https://www.elobservador.com.uy/cafe-y-negocios/informe-revela-cuantos-eneros-se-necesita-alquilar-una-propiedad-punta-del-este-recuperar-su-inversion-n6066222",
  januaryPct: 4,
  januaries: 25,
  rangePct: [3.4, 5.1] as const,
  laBarraApartmentsPct: 5.1,
  joseIgnacioHousesPct: 3.6,
  fourBedroomHousesPct: 3,
  montevideoAnnualGrossPct: 5.3,
  commonExpensesPctOfValue: 2,
});

/** Punta Ballena to José Ignacio, in the neighbourhood names InfoCasas itself uses. */
export const PUNTA_DEL_ESTE_ZONES = new Set([
  "punta ballena", "portezuelo", "pinares", "playa mansa", "playa brava", "peninsula", "roosevelt", "aidy grill",
  "san rafael", "cantegril", "punta del este", "golf", "lugano", "parque del golf", "rincon del indio", "beverly hills",
  "la barra", "montoya", "manantiales", "el chorro", "balneario buenos aires", "jose ignacio", "la juanita",
  "el tesoro", "san vicente", "laguna del sauce", "barrio parque burnett", "punta piedras",
].map(flatten));

function pooled<T extends { saleN: number }>(rows: readonly T[], value: (row: T) => number): { pct: number | null; saleN: number } {
  const saleN = rows.reduce((sum, row) => sum + row.saleN, 0);
  if (!saleN) return { pct: null, saleN: 0 };
  return { pct: round(rows.reduce((sum, row) => sum + value(row) * row.saleN, 0) / saleN, 2), saleN };
}

export function validationRows(annual: readonly AnnualZoneRow[], summer: readonly SeasonZoneRow[]): YieldValidationRow[] {
  const inPde = (row: SeasonZoneRow) => row.department === "Maldonado" && PUNTA_DEL_ESTE_ZONES.has(flatten(row.neighborhood));
  const named = (names: string[]) => (row: SeasonZoneRow) => inPde(row) && names.includes(flatten(row.neighborhood));
  const line = (id: string, label: string, reportedPct: number | null, rows: SeasonZoneRow[]): YieldValidationRow => {
    const result = pooled(rows, row => row.januaryPct);
    return { id, label, reportedPct, ourPct: result.pct, saleN: result.saleN, rentN: rows.reduce((sum, row) => sum + row.seasonN, 0) };
  };
  const pde = summer.filter(inPde);
  const montevideo = annual.filter(row => row.department === "Montevideo" && row.propertyType === "apartamento");
  const mvd = pooled(montevideo, row => row.grossPct);
  return [
    line("pde-january", "Punta del Este (Punta Ballena a José Ignacio): un enero sobre el valor", INFOCASAS_REPORT.januaryPct, pde),
    line("la-barra-apartments", "Apartamentos en La Barra", INFOCASAS_REPORT.laBarraApartmentsPct,
      pde.filter(row => named(["la barra"])(row) && row.propertyType === "apartamento")),
    line("jose-ignacio-houses", "Casas en José Ignacio", INFOCASAS_REPORT.joseIgnacioHousesPct,
      pde.filter(row => named(["jose ignacio"])(row) && row.propertyType === "casa")),
    line("four-bedroom-houses", "Casas de 4 dormitorios en La Barra, Montoya, Manantiales y José Ignacio", INFOCASAS_REPORT.fourBedroomHousesPct,
      pde.filter(row => named(["la barra", "montoya", "manantiales", "jose ignacio"])(row) && row.propertyType === "casa" && row.bedrooms === 4)),
    line("brava-mansa-3br", "Apartamentos de 3 dormitorios en Playa Brava y Playa Mansa", null,
      pde.filter(row => named(["playa brava", "playa mansa"])(row) && row.propertyType === "apartamento" && row.bedrooms === 3)),
    { id: "montevideo-annual", label: "Montevideo: apartamento alquilado todo el año (bruto)", reportedPct: INFOCASAS_REPORT.montevideoAnnualGrossPct,
      ourPct: mvd.pct, saleN: mvd.saleN, rentN: montevideo.reduce((sum, row) => sum + row.rentN, 0) },
  ];
}
