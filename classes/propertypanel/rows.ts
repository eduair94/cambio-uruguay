// One row per advert for the owners' panel: its estimate, how long it may take, its agency and copies.
//
// Pure. An advert is estimated from the others: its own home, its copies and everything of its agency
// are hidden, or an agency with half a neighbourhood would be told that its prices are the market's.
import type { OpportunityListing } from "../propertyopportunities/types";
import type { PublicSaleListing } from "../propertysales/types";
import { ASKING_POLICY, buildAskingModel, copyKey, type AskingModel, type AskingObservation } from "../propertyyield/askingModel";
import { rentObservations, saleObservations, summerZones } from "../propertyyield/observations";
import { isPriceEvidence } from "../propertysales/currency";
import type { SeasonalRentalListing } from "../propertyyield/types";
import { flatten } from "../rentals/normalize";
import { buildAgencies, type JudgedNames, type PanelAdvert } from "./agencies";
import { estimatorOf } from "./estimator";
import { homesOf } from "./homes";
import { dayOf } from "./spells";
import type { LearnedTime, Spell, TimeCheck, TimeModel } from "./time";
import type { PanelAccuracy, PanelResult, PanelRow } from "./types";
import { buildZones, zoneIdOf } from "./zones";

/**
 * Longer than half of its zone says nothing: half of the adverts are. From one and a half times on they are a third
 * in rent and a quarter in sale (31/12/2026).
 */
export const LATE_TIMES = 1.5;

/** An advert on offer, as its portal gives it. */
export interface PanelListing extends Omit<PanelAdvert, "price" | "currency"> {
  listingId: string;
  page: string;
  url: string;
  areaM2: number | null;
  price: PanelRow["price"];
  currencyInferred?: true;
  since: string | null;
  changes: number;
  changedPct: number | null;
  lastPct: number | null;
  changedOn: string | null;
  /** Still on its portal. The ones that left get no row, but the estimate learned from them. */
  live: boolean;
}

export interface PanelInput {
  now: string;
  usdUyu: number;
  adverts: readonly PanelListing[];
  /** What the estimate learns from. An advert that is not here gets none (see rentalAdapter.ts). */
  rentals: readonly OpportunityListing[];
  sales: readonly PublicSaleListing[];
  seasonal: readonly SeasonalRentalListing[];
  /** The business of Google Maps of each name of an agency, from the last run of `currency-agency-business`. */
  places?: ReadonlyMap<string, string>;
  /** Names of agencies that a public page joins, or that somebody told apart (links.ts). */
  links?: readonly JudgedNames[];
  time: { model: TimeModel; check: TimeCheck; learned: LearnedTime; live: ReadonlyMap<string, Spell>; spells: readonly Spell[]; range: { from: number; to: number }; today: number; departures: number };
}

const ACCURACY_SAMPLE = 3_000;

function accuracyOf(model: AskingModel): PanelAccuracy {
  const { n, medianErrorPct, within20Pct, rangeHoldsPct } = model.measure(ACCURACY_SAMPLE, { hideSeller: true });
  return { n, medianErrorPct, within20Pct, rangeHoldsPct };
}

/** Says on each advert which home it is, what is true of that home, and which advert stands for it. */
function gatherHomes(rows: PanelRow[]): void {
  const names = homesOf(rows), homes = new Map<string, PanelRow[]>();
  for (const row of rows) homes.set(names.get(row.id)!, [...(homes.get(names.get(row.id)!) ?? []), row]);
  // With an estimate before without one; then the first published.
  const rank = (row: PanelRow): string => `${row.estimate ? 0 : 1}|${row.since ?? "9"}|${row.id}`;
  for (const [home, adverts] of homes) {
    const portals = [...new Set(adverts.map(row => row.source))].sort(), since = adverts.flatMap(row => row.since ?? []).sort()[0] ?? null;
    const moved = adverts.reduce((a, b) => ((b.changedOn ?? "") > (a.changedOn ?? "") ? b : a)), leads = new Map<string | null, PanelRow>();
    for (const row of adverts) {
      const best = leads.get(row.agencyId);
      if (!best || rank(row) < rank(best)) leads.set(row.agencyId, row);
    }
    for (const row of adverts) Object.assign(row, { home, portals, homeSince: since, homeLastPct: moved.lastPct, homeChangedOn: moved.changedOn, lead: leads.get(row.agencyId) === row });
  }
}

export function buildPanel(input: PanelInput): PanelResult {
  const { usdUyu, adverts, time } = input, now = Date.parse(input.now);
  const read = adverts.map(({ price, ...advert }) => ({ ...advert, price: price.amount, currency: price.currency }));
  const index = buildAgencies(read.filter(advert => advert.live), input.places, input.links);
  // Whose is each home the estimate learns from, also the ones that left: an agency's flats of last
  // week would come back to it as «the market».
  const learned = buildAgencies(read, input.places, input.links);
  const summer = summerZones(input.seasonal, now);

  // The home of an advert as the model knows it: absent when the model would not learn from it either.
  const homes = new Map<string, AskingObservation>();
  for (const row of input.rentals) {
    const [home] = rentObservations([row], summer, now, usdUyu);
    if (home) homes.set(row.id, home);
  }
  for (const row of input.sales) {
    const [home] = saleObservations([row], usdUyu);
    if (home) homes.set(row.id, home);
  }
  const models = { rent: buildAskingModel(rentObservations(input.rentals, summer, now, usdUyu)), sale: buildAskingModel(saleObservations(input.sales.filter(isPriceEvidence), usdUyu)) };
  const accuracy = { rent: accuracyOf(models.rent), sale: accuracyOf(models.sale) };

  const agenciesUnder = (id: string): string[] => [index.of(id), learned.of(id)].flatMap(agency => agency?.agencyId ?? []);
  /** Agencies behind each home of the model: one home may have several adverts. */
  const agenciesOf = new Map<string, Set<string>>();
  for (const advert of adverts) {
    const home = homes.get(advert.id), key = `${advert.operation}|${home?.id}`;
    // Both readings: a copy that left can make doubtful in one what the other still knows.
    for (const id of home ? agenciesUnder(advert.id) : []) agenciesOf.set(key, (agenciesOf.get(key) ?? new Set()).add(id));
  }

  const estimateOf = (advert: PanelListing): PanelRow["estimate"] => {
    const home = homes.get(advert.id), own = agenciesUnder(advert.id);
    if (!home) return null;
    const same = new Set([home.id, ...learned.copies(advert.id).flatMap(id => homes.get(id)?.id ?? [])]), copy = copyKey(home);
    const found = models[advert.operation].estimate(home, home.scopes, {
      hidden: other => same.has(other.id) || other.copy === copy || own.some(id => agenciesOf.get(`${advert.operation}|${other.id}`)?.has(id)),
    });
    // Three times what the others ask is a typo or another kind of home: the model drops such a comparable too.
    if (!found || Math.abs(Math.log(home.askUsd / found.usd)) > ASKING_POLICY.outlier) return null;
    return {
      usd: Math.round(found.usd), lowUsd: Math.round(found.lowUsd), highUsd: Math.round(found.highUsd), n: found.n,
      gapPct: Number((100 * (home.askUsd / found.usd - 1)).toFixed(1)),
    };
  };

  const rows = adverts.filter(advert => advert.live).map((advert): PanelRow => {
    const agency = index.of(advert.id), copies = index.copies(advert.id), spell = time.live.get(advert.listingId);
    // An advert by season is not on offer the way the others are.
    const timed = advert.operation === "rent" && spell && homes.has(advert.id);
    return {
      id: advert.id, operation: advert.operation, source: advert.source, listingId: advert.listingId, page: advert.page, url: advert.url, title: advert.title,
      department: advert.department, neighborhood: advert.neighborhood, zone: [advert.operation, flatten(advert.department), flatten(advert.neighborhood)].join("|"),
      propertyType: advert.propertyType, bedrooms: advert.bedrooms, areaM2: advert.areaM2, price: advert.price, ...(advert.currencyInferred && { currencyInferred: true as const }),
      priceUsd: Math.round(advert.price.currency === "USD" ? advert.price.amount : advert.price.amount / usdUyu),
      estimate: estimateOf(advert),
      time: timed ? time.model.of({ ...spell, ageDays: Math.max(0, time.today - spell.start) }) : null,
      since: advert.since, changes: advert.changes, changedPct: advert.changedPct, lastPct: advert.lastPct, changedOn: advert.changedOn, zoneAgeDays: null, late: false, agencyId: agency?.agencyId ?? null, agencyBasis: agency?.basis ?? null, copies,
      home: advert.id, portals: [advert.source], homeSince: advert.since, homeLastPct: advert.lastPct, homeChangedOn: advert.changedOn, lead: true,
    };
  });
  gatherHomes(rows);
  const zones = buildZones(rows, index.agencies, time.spells, { today: time.today, ...time.range }), ages = new Map(zones.map(zone => [zone.id, zone.ageDays]));
  for (const row of rows) {
    row.zoneAgeDays = ages.get(zoneIdOf(row)) ?? null;
    row.late = row.homeSince !== null && row.zoneAgeDays !== null && time.today - dayOf(row.homeSince) > row.zoneAgeDays * LATE_TIMES;
  }
  const count = (operation: "rent" | "sale") => {
    const own = rows.filter(row => row.operation === operation);
    return { total: own.length, estimated: own.filter(row => row.estimate).length, timed: own.filter(row => row.time).length, withAgency: own.filter(row => row.agencyId).length };
  };
  return {
    rows, agencies: index.agencies, zones, estimator: estimatorOf(models, { generatedAt: input.now, usdUyu, accuracy, time: { learned: time.learned, check: time.check } }),
    meta: {
      key: "uy", version: 1, generatedAt: input.now, usdUyu, rows: { rent: count("rent"), sale: count("sale") }, accuracy, departures: time.departures, timeCheck: time.check, agencies: index.agencies.length,
    },
  };
}
