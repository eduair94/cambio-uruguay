// Estimated rent and gross yield of each sale advert, from what comparable homes ASK.
//
// Pure. The job (sync_property_opportunities.ts) hands it the rental universe the opportunity engine
// already reads, the temporary-rental adverts of sync_seasonal_rentals.ts and the public sale rows,
// and writes the result into each sale row and into one snapshot. Rules, all measurable:
//   * the year-round rent of a home comes from the adverts most like it, corrected by what differs
//     (askingModel.ts), with a range calibrated on adverts whose rent is known. The zone is the
//     advert's neighbourhood and the next streets, else its locality, else (small departments only)
//     the department.
//   * the tables by zone, the summer figures and `homesIn` are medians of a cohort fixed BEFORE
//     looking at prices: same department, zone, housing type and bedrooms.
//   * furniture is never counted: an advert of a sale that says "amoblado" is estimated as empty.
//   * asking rents, not signed contracts, and gross figures: costs, vacancy and taxes are the
//     reader's to add in the ficha calculator (app/utils/propertyRentability.ts), with the advert's
//     own common expenses filled in.
//   * an estimate outside 1–20 % gross a year (or 0,5–15 % for one January) says the cohort does
//     not describe that advert (a lot priced as a house, a rent typed in pesos) and is withheld.
//   * the summer and the year are separate estimates and are never added together.
import { flatten } from "../rentals/normalize";
import type { OpportunityListing } from "../propertyopportunities/types";
import type { PublicSaleListing } from "../propertysales/types";
import { isPriceEvidence } from "../propertysales/currency";
import { buildAskingModel, type AskingModel, type HomeFeatures, type KnownAsk } from "./askingModel";
import {
  bedroomsKey, fresh, isFinishedHome, OBSERVATION_POLICY, rentObservations, saleArea, saleFeatures, saleObservations, saleUsd,
  summerZones as summerZonesOf, zoneKeys,
} from "./observations";
import { declaredRentUsd } from "./advertText";
import { rentalDeals, type RentEvidence } from "./deals";
import { netYieldPct } from "./net";
import { presaleOf, presaleSummary } from "./presale";
import { saysFinished } from "../propertysales/presaleText";
import { februaryOf, januaryOf } from "./seasonalSource";
import type {
  AnnualRentEstimate, AnnualZoneRow, HousingType, Presale, PropertyYieldSnapshot, SaleRentability, SeasonRentEstimate,
  SeasonZoneRow, SeasonalRentalListing, YieldAccuracy, YieldAccuracyRow, YieldScope, YieldValidationRow,
} from "./types";

export const YIELD_POLICY = Object.freeze({
  ...OBSERVATION_POLICY,
  minimumAnnual: { barrio: 6, localidad: 8, departamento: 10 } as Record<YieldScope, number>,
  minimumAnnualSellers: 3,
  minimumSeason: { barrio: 5, localidad: 8, departamento: Infinity } as Record<YieldScope, number>,
  minimumSeasonSellers: 2,
  minimumSaleCohort: 8,
  /**
   * Below/above this the cohort does not describe the advert. Percent. Measured 2026-12-06 on the
   * first published run: zone medians span 2.5–12 % gross and 1.7–7.8 % a January, while the adverts
   * the "highest yield" sort put first at 1–20 % were a 349 m² house compared with flats, a 50 m² unit
   * in the wrong neighbourhood and a home to renovate.
   */
  grossBand: [1, 12] as const,
  januaryBand: [0.5, 10] as const,
  /** Values beyond q25/3 … q75×3 of their own cohort are typos (pesos as dollars, a day as a month). */
  bandFactor: 3,
  /** Known adverts estimated blind on every run, to set the range and publish the error. */
  accuracySample: 4000,
  /** Comparables stored with each estimate: what the ficha shows. */
  comparables: 6,
});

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

const cohortKey = (zone: string, type: HousingType, bedrooms: number) => `${zone}|${type}|${bedrooms}`;

interface RentPoint { monthlyUsd: number; seller: string }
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

/** Monthly common expenses the advert gives, in dollars. */
export function saleExpensesUsd(row: Pick<PublicSaleListing, "expenses">, usdUyu: number): number | null {
  if (!row.expenses) return null;
  return row.expenses.currency === "USD" ? row.expenses.amount : row.expenses.amount / usdUyu;
}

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
  annual: { rentUsd: number; q25Usd: number; q75Usd: number; n: number; summerMarket: boolean } | null;
  season: Pick<SeasonRentEstimate, "januaryUsd" | "q25Usd" | "q75Usd" | "n"> | null;
}

export interface YieldModel {
  /** One advert on its own, without the verdict that needs the others (`deal` stays null). */
  rentabilityOf(sale: PublicSaleListing): SaleRentability | null;
  /** The estimate of every advert of `sales`, by key, with the opportunities to buy and rent out. */
  estimates(): Map<string, SaleRentability>;
  /** The adverts of homes not built yet, by key. */
  presales(): Map<string, Presale>;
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

  const summerZones = summerZonesOf(input.seasonal, now);
  let seasonalRentals = 0;
  for (const row of input.seasonal) {
    if (!fresh(row.lastSeen, now, YIELD_POLICY.seasonalFreshDays)) continue;
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    const bedrooms = bedroomsKey(row.bedrooms), january = januaryOf(row.seasons);
    if (bedrooms === null || january === null) continue;
    const point = { january, february: februaryOf(row.seasons),
      reveillon: row.seasons.find(item => item.key === "reveillon")?.usd ?? null, seller: row.sellerName };
    for (const scope of ["barrio", "localidad"] as const) {
      if (zones[scope]) push(season, cohortKey(zones[scope]!, row.propertyType, bedrooms), point);
    }
    seasonalRentals++;
  }

  const observations = rentObservations(input.rentals, summerZones, now, input.usdUyu);
  const annualRentals = observations.length;
  for (const { scopes, propertyType, bedrooms, askUsd, seller } of observations) {
    for (const zone of Object.values(scopes)) push(rent, cohortKey(zone!, propertyType, bedrooms), { monthlyUsd: askUsd, seller });
  }

  for (const row of input.sales) {
    const bedrooms = bedroomsKey(row.bedrooms), priceUsd = saleUsd(row.price, input.usdUyu);
    if (bedrooms === null || priceUsd === null || !isPriceEvidence(row)) continue;
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    const clean = isFinishedHome(row);
    const builtM2 = saleArea(row);
    for (const zone of Object.values(zones)) push(sale, cohortKey(zone!, row.propertyType, bedrooms), { priceUsd, clean, builtM2 });
    if (zones.barrio && !zoneLabel.has(zones.barrio)) {
      zoneLabel.set(zones.barrio, { department: row.department, locality: row.locality, neighborhood: row.neighborhood });
    }
  }

  // Fitted the first time an estimate needs them: the lands job only asks for `homesIn`.
  let rentModel: AskingModel | null = null, accuracy: YieldAccuracy | null = null, priceModel: AskingModel | null = null;
  const rents = (): AskingModel => {
    if (rentModel) return rentModel;
    rentModel = buildAskingModel(observations);
    accuracy = accuracyOf(rentModel);
    return rentModel;
  };
  const annualCache = new Map<string, { values: number[]; n: number } | null>();
  const annualCohort = (key: string, scope: YieldScope) => {
    if (annualCache.has(key)) return annualCache.get(key)!;
    const points = rent.get(key) || [];
    const values = banded(points.map(point => point.monthlyUsd));
    const ok = values.length >= YIELD_POLICY.minimumAnnual[scope] && sellers(points) >= YIELD_POLICY.minimumAnnualSellers;
    const result = ok ? { values, n: values.length } : null;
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

  /** What the opportunities ask of each estimate and nobody publishes. */
  const evidence = new Map<string, RentEvidence>();
  /** Estimate over what the tenant pays, of every advert that says it. */
  const rented: number[] = [];
  const annualOf = (row: PublicSaleListing, priceUsd: number, bedrooms: number): AnnualRentEstimate | null => {
    const zones = zoneKeys(row.department, row.locality, row.neighborhood);
    const estimate = rents().estimate(saleFeatures(row, bedrooms), zones);
    if (!estimate) return null;
    const grossPct = 1200 * estimate.usd / priceUsd;
    if (grossPct < YIELD_POLICY.grossBand[0] || grossPct > YIELD_POLICY.grossBand[1]) return null;
    const summerMarket = isSummerMarket(zones), expensesUsd = saleExpensesUsd(row, input.usdUyu);
    const net = (rentUsd: number) => netYieldPct({ priceUsd, rentUsd, expensesUsd, summerMarket });
    const declared = declaredRentUsd(row, input.usdUyu);
    if (declared !== null) rented.push(estimate.usd / declared);
    evidence.set(row.key, { effectiveN: estimate.effectiveN, typicalAreaM2: estimate.typicalAreaM2, expensesUsd, net });
    return {
      rentUsd: round(estimate.usd), lowUsd: round(estimate.lowUsd), highUsd: round(estimate.highUsd), n: estimate.n, scope: estimate.scope,
      errorPct: estimate.errorPct, summerMarket, grossPct: round(grossPct, 2), netPct: round(net(estimate.usd), 2),
      // Far from any comparable it is more likely a figure we misread.
      declaredRentUsd: declared !== null && declared > estimate.usd / 2 && declared < estimate.usd * 2 ? round(declared) : null,
      comparables: estimate.comparables.slice(0, YIELD_POLICY.comparables).map(item => ({ key: item.id, usd: round(item.adjustedUsd) })),
    };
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
    return { version: 2, priceUsd: round(priceUsd), usdUyu: input.usdUyu, annual, season: seasonEstimate, pricePosition, deal: null };
  };

  const prices = (): AskingModel => priceModel ??= buildAskingModel(saleObservations(input.sales.filter(isPriceEvidence), input.usdUyu));
  /** What the finished homes most like it ask. */
  const askingPrice = (row: PublicSaleListing, home?: HomeFeatures) => {
    const bedrooms = bedroomsKey(row.bedrooms), priceUsd = saleUsd(row.price, input.usdUyu);
    if (bedrooms === null || priceUsd === null) return null;
    return prices().estimate(home ?? saleFeatures(row, bedrooms), zoneKeys(row.department, row.locality, row.neighborhood),
      { hidden: other => other.id === row.key || other.askUsd === priceUsd });
  };
  let homes: Map<string, Presale> | null = null, priceErrorPct: number | null = null;
  const readPresales = (): Map<string, Presale> => {
    // Sets the published range, and says how far it falls from finished homes whose price is known.
    priceErrorPct = prices().measure(YIELD_POLICY.accuracySample, { hideSeller: true }).medianErrorPct;
    return new Map(input.sales.flatMap(row => {
      const bedrooms = bedroomsKey(row.bedrooms), priceUsd = saleUsd(row.price, input.usdUyu);
      if (bedrooms === null || priceUsd === null || !row.conditions.includes("project") || saysFinished(`${row.title}. ${row.description}`, row.lastSeen)) return [];
      // Whoever moves in finds it new, whether or not the advert has the words.
      const home = { ...saleFeatures(row, bedrooms), brandNew: true }, zones = zoneKeys(row.department, row.locality, row.neighborhood);
      return [[row.key, presaleOf(row, input.now,
        { priceUsd, areaM2: home.areaM2, expensesUsd: saleExpensesUsd(row, input.usdUyu), summerMarket: isSummerMarket(zones) },
        { finished: () => askingPrice(row, home), rent: () => rents().estimate(home, zones) })] as const];
    }));
  };
  const presales: YieldModel["presales"] = () => homes ??= readPresales();

  let published: Map<string, SaleRentability> | null = null;
  const estimates: YieldModel["estimates"] = () => {
    if (published) return published;
    published = new Map();
    for (const row of input.sales) {
      const estimate = rentabilityOf(row);
      if (estimate) published.set(row.key, estimate);
    }
    if (accuracy && rented.length >= 40) {
      const ratios = [...rented].sort((a, b) => a - b), errors = ratios.map(ratio => Math.abs(ratio - 1)).sort((a, b) => a - b);
      accuracy = { ...accuracy, rented: { n: rented.length, medianErrorPct: round(100 * quantile(errors, 0.5), 1), biasPct: round(100 * (quantile(ratios, 0.5) - 1), 1) } };
    }
    for (const [key, deal] of rentalDeals(input.sales, published, evidence, askingPrice, now)) published.get(key)!.deal = deal;
    return published;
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
    let withAnnual = 0, withSeason = 0, deals = 0;
    for (const estimate of estimates().values()) {
      if (estimate.annual) withAnnual++;
      if (estimate.season) withSeason++;
      if (estimate.deal) deals++;
    }
    return {
      key: "uy", version: 1, generatedAt: new Date(now).toISOString(), usdUyu: input.usdUyu, seasonalReadAt,
      inputs: { sales: input.sales.length, annualRentals, seasonalRentals },
      annualZones: annualZones.slice(0, 600), seasonZones: seasonZones.slice(0, 400),
      validation: validationRows(annualZones, seasonZones), coverage: { withAnnual, withSeason, deals }, accuracy, presale: presaleSummary(input.sales, presales(), priceErrorPct),
    };
  };

  return { rentabilityOf, estimates, presales, homesIn, snapshot };
}

const LARGE_DEPARTMENTS = ["Montevideo", "Canelones", "Maldonado"];

/** Estimates a sample of adverts whose rent is known, and says how far it fell, by place and type. */
function accuracyOf(model: AskingModel): YieldAccuracy | null {
  const result = model.measure(YIELD_POLICY.accuracySample);
  if (result.medianErrorPct === null || result.within20Pct === null) return null;
  const errorsOf = (rows: readonly KnownAsk[]) => rows.flatMap(row => row.estimate ? [Math.abs(row.estimate.usd / row.askUsd - 1)] : []).sort((a, b) => a - b);
  const rows: YieldAccuracyRow[] = [...LARGE_DEPARTMENTS, "resto"].flatMap(place => (["apartamento", "casa"] as const).flatMap(propertyType => {
    const errors = errorsOf(result.rows.filter(row => row.propertyType === propertyType &&
      (place === "resto" ? !LARGE_DEPARTMENTS.includes(row.department) : row.department === place)));
    // With fewer known adverts the figure would move from one run to the next.
    return errors.length < 40 ? [] : [{ place, propertyType, n: errors.length, medianErrorPct: round(100 * quantile(errors, 0.5), 1),
      within20Pct: round(100 * errors.filter(error => error < 0.2).length / errors.length, 1) }];
  }));
  return { n: result.n, coveragePct: result.coveragePct, medianErrorPct: result.medianErrorPct, within20Pct: result.within20Pct,
    rangeHoldsPct: result.rangeHoldsPct, rows, rented: null };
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
