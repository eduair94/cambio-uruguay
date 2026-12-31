// How long a home for rent takes to stop being advertised, in weeks.
//
// Pure. What is measured is an advert withdrawn and not put up again, which is assumed to be a rental:
// nobody tells us it was. Three things would bend the figure, and each has its rule:
//   * an advert still up has not lasted «this much», it has lasted at least this much (censoring);
//   * departures are recorded since 2026-12-01: an advert published in October counts from that day on,
//     or only the ones that lasted would be in the sample (delayed entry, `range.from`);
//   * an advert is declared gone after ten days unseen, so nothing can be gone in the last ten: those
//     days are left out (`range.to`), or every advert would look slower than it is.
// An advert that is probably gone, but whose portal said nothing clear, counts for that probability.
// The daily chance of leaving depends on the age of the advert and its portal (Mercado Libre's expire
// at 30 days), times what its price and its place change it. docs/app/PROPERTY_PANEL.md.

import { flatten } from "../rentals/normalize";

export interface Spell {
  /** Days since the epoch: published, and last seen. */
  start: number;
  end: number;
  /** How sure it is that it left on `end`, 0 to 1: where the portal said nothing clear, a share. */
  gone: number;
  source: string;
  department: string;
  neighborhood: string;
  propertyType: string;
  bedrooms: number | null;
  /** Asking price against its estimate, in percent. */
  gapPct: number | null;
}

export type TimeTier = "fast" | "normal" | "slow";
export interface TimeEstimate {
  /** One in four of the similar adverts has left by `fromWeeks`, half by `halfWeeks`, three in four by
   *  `toWeeks`; null = later than `maximumWeeks`. */
  fromWeeks: number | null;
  halfWeeks: number | null;
  toWeeks: number | null;
  tier: TimeTier | null;
  /** Departures behind the answer. */
  n: number;
  scope: "barrio" | "departamento" | "pais";
  provisional: true;
}

export interface TimeHome extends Pick<Spell, "source" | "department" | "neighborhood" | "propertyType" | "bedrooms" | "gapPct"> {
  /** Days already published: the answer counts from today. */
  ageDays?: number;
}

export interface TimeModel {
  of(home: TimeHome): TimeEstimate | null;
}

export interface TimeCheck {
  n: number;
  heldOutDays: number;
  /** Portal by portal: one that came out badly does not hide behind the others. */
  portals: PortalCheck[];
}

export interface PortalCheck {
  source: string;
  n: number;
  foretoldPct: number;
  observedPct: number;
  tiers: { tier: TimeTier; n: number; foretoldPct: number; observedPct: number }[];
  /** The weeks of this portal's adverts came out about as foretold; and its fast and slow ones too. */
  weeksPublishable: boolean;
  tiersPublishable: boolean;
  /** What this run and the ones before it found, latest first. One day alone changes neither. */
  runs: { weeks: boolean; tiers: boolean }[];
}

export const TIME_POLICY = Object.freeze({
  /** Departures a portal needs before it says anything, and a place before it speaks for itself. */
  minimumDepartures: 100,
  minimumPlaceDepartures: 30,
  /** Weight of «like everybody» against what a price band or a place shows, in departures. */
  shrink: 20,
  /** How much likelier to leave each day than the average makes an advert fast, and its inverse slow. */
  tier: 1.2,
  maximumWeeks: 26,
  heldOutDays: 9,
  worstGapPts: 5,
  /** In nine days about one in ten leaves: five points alone would forgive missing by half. */
  worstGapShare: 0.25,
  minimumChecked: 100,
  runsToChange: 3,
});

/** First age, in days, of each stretch with its own chance of leaving. */
const AGES = [0, 7, 14, 28, 35, 60, 90];
const GAPS = [-15, -5, 5, 15];
const stretch = (age: number): number => AGES.filter(from => age >= from).length - 1;
const gapBand = (gapPct: number | null): string => (gapPct === null ? "" : String(GAPS.filter(edge => gapPct >= edge).length));
const placeOf = (row: Pick<Spell, "department" | "neighborhood">): string => (row.neighborhood ? `${flatten(row.department)}|${flatten(row.neighborhood)}` : "");
const departmentOf = (row: Pick<Spell, "department">): string => flatten(row.department);
const kindOf = (row: Pick<Spell, "propertyType" | "bedrooms">): string => (row.bedrooms === null ? "" : `${row.propertyType}|${Math.min(row.bedrooms, 4)}`);

interface Range {
  /** First day a departure could be recorded, and last one it can be known today. */
  from: number;
  to: number;
}
interface Factor { seen: number; expected: number }
const ratio = ({ seen, expected }: Factor): number => (seen + TIME_POLICY.shrink) / (expected + TIME_POLICY.shrink);

function add(map: Map<string, Factor>, key: string, seen: number, expected: number): void {
  if (!key) return;
  const factor = map.get(key) ?? { seen: 0, expected: 0 };
  factor.seen += seen;
  factor.expected += expected;
  map.set(key, factor);
}

/** Days at risk inside the range, stretch by stretch, and the stretch where it left (-1: it did not). */
function exposure(row: Spell, { from, to }: Range): { days: number[]; left: number } | null {
  const first = Math.max(row.start, from), last = Math.min(row.end, to);
  if (last < first) return null;
  const days = AGES.map((age, i) => {
    const begins = Math.max(first, row.start + age), ends = Math.min(last, row.start + (AGES[i + 1] ?? Infinity) - 1);
    return Math.max(0, ends - begins + 1);
  });
  return { days, left: row.gone > 0 && row.end <= to ? stretch(row.end - row.start) : -1 };
}

interface Fitted {
  baseline: Map<string, { hazard: number[]; departures: number }>;
  multiplier(home: TimeHome): number;
  hazardAt(home: TimeHome, age: number, multiplier: number): number;
  place(home: TimeHome): { scope: TimeEstimate["scope"]; n: number } | null;
}

/** What was learned from the spells, without them: the estimator answers with it (estimator.ts). */
export interface LearnedTime {
  portals: { source: string; departures: number; hazard: number[] }[];
  /** Departures seen and expected by price band, type and bedrooms, department and place, in that order. */
  factors: [key: string, seen: number, expected: number][][];
}
/** What each list of `factors` is about. */
const CAUSES: ((row: TimeHome) => string)[] = [row => gapBand(row.gapPct), kindOf, departmentOf, placeOf];
const DEPARTMENT = 2, PLACE = 3;

function learnHazards(spells: readonly Spell[], range: Range): LearnedTime {
  const rows = spells.flatMap(row => {
    const at = exposure(row, range);
    return at ? [{ row, ...at }] : [];
  });
  const counts = new Map<string, { days: number[]; left: number[] }>();
  for (const { row, days, left } of rows) {
    let count = counts.get(row.source);
    if (!count) counts.set(row.source, (count = { days: AGES.map(() => 0), left: AGES.map(() => 0) }));
    days.forEach((value, i) => (count.days[i]! += value));
    if (left >= 0) count.left[left]! += row.gone;
  }
  const portals: LearnedTime["portals"] = [];
  for (const [source, { days, left }] of counts) {
    const departures = left.reduce((sum, value) => sum + value, 0);
    if (departures < TIME_POLICY.minimumDepartures) continue;
    const overall = departures / days.reduce((sum, value) => sum + value, 0);
    // A stretch nobody reached yet takes the portal's average.
    portals.push({ source, departures, hazard: days.map((value, i) => (left[i]! + 5) / (value + 5 / overall)) });
  }

  // Each cause is measured on what the previous ones leave unexplained.
  const baseline = new Map(portals.map(portal => [portal.source, portal]));
  const known = rows.flatMap(({ row, days, left }) => {
    const base = baseline.get(row.source);
    return base ? [{ row, left, expected: days.reduce((sum, value, i) => sum + value * base.hazard[i]!, 0) }] : [];
  });
  const factors = CAUSES.map(keyOf => {
    const map = new Map<string, Factor>();
    for (const item of known) add(map, keyOf(item.row), item.left >= 0 ? item.row.gone : 0, item.expected);
    for (const item of known) item.expected *= factorOf(map, keyOf(item.row));
    return [...map].map(([key, { seen, expected }]): [string, number, number] => [key, seen, expected]);
  });
  return { portals, factors };
}

const factorOf = (map: ReadonlyMap<string, Factor>, key: string): number => (map.has(key) ? ratio(map.get(key)!) : 1);

function fittedFrom({ portals, factors }: LearnedTime): Fitted {
  const baseline: Fitted["baseline"] = new Map(portals.map(portal => [portal.source, portal]));
  const maps = factors.map(rows => new Map(rows.map(([key, seen, expected]) => [key, { seen, expected }])));
  const seen = (cause: number, key: string): number => maps[cause]!.get(key)?.seen ?? 0;
  return {
    baseline,
    multiplier: home => maps.reduce((product, map, cause) => product * factorOf(map, CAUSES[cause]!(home)), 1),
    hazardAt: (home, age, multiplier) => Math.min(0.5, baseline.get(home.source)!.hazard[stretch(age)]! * multiplier),
    place: home => {
      const base = baseline.get(home.source);
      if (!base) return null;
      const here = seen(PLACE, placeOf(home)), around = seen(DEPARTMENT, departmentOf(home));
      if (here >= TIME_POLICY.minimumPlaceDepartures) return { scope: "barrio", n: Math.round(here) };
      if (around >= TIME_POLICY.minimumPlaceDepartures) return { scope: "departamento", n: Math.round(around) };
      return { scope: "pais", n: Math.round(base.departures) };
    },
  };
}

const tierOf = (multiplier: number): TimeTier => (multiplier >= TIME_POLICY.tier ? "fast" : multiplier <= 1 / TIME_POLICY.tier ? "slow" : "normal");

/** `check`: without it, everything the model says comes out (the tests of the fit itself). */
export function fitTime(spells: readonly Spell[], range: Range, check?: TimeCheck): TimeModel {
  return timeModelFrom(learnHazards(spells, range), check);
}

/** The model back from what it learned. */
export function timeModelFrom(learned: LearnedTime, check?: TimeCheck): TimeModel {
  const fitted = fittedFrom(learned);
  return {
    of: home => {
      const place = fitted.place(home), portal = check?.portals.find(item => item.source === home.source);
      if (!place || (check && !portal?.weeksPublishable)) return null;
      const multiplier = fitted.multiplier(home), age = Math.max(0, home.ageDays ?? 0);
      const staying: number[] = [];
      for (let day = 0, left = 1; day < TIME_POLICY.maximumWeeks * 7; day++) staying.push((left *= 1 - fitted.hazardAt(home, age + day, multiplier)));
      const weeksUntil = (share: number): number | null => {
        const day = staying.findIndex(left => left <= share);
        return day < 0 ? null : Math.max(1, Math.round((day + 1) / 7));
      };
      return {
        fromWeeks: weeksUntil(0.75), halfWeeks: weeksUntil(0.5), toWeeks: weeksUntil(0.25),
        tier: !check || portal!.tiersPublishable ? tierOf(multiplier) : null, ...place, provisional: true,
      };
    },
  };
}

interface Tally { n: number; foretold: number; observed: number }

function percentages({ n, foretold, observed }: Tally): { n: number; foretoldPct: number; observedPct: number } {
  return { n, foretoldPct: Number(((100 * foretold) / n).toFixed(1)), observedPct: Number(((100 * observed) / n).toFixed(1)) };
}
const cameTrue = ({ n, foretoldPct, observedPct }: ReturnType<typeof percentages>): boolean => {
  const gap = Math.abs(foretoldPct - observedPct);
  return n >= TIME_POLICY.minimumChecked && gap <= TIME_POLICY.worstGapPts && gap <= TIME_POLICY.worstGapShare * observedPct;
};

/** Learns without the last days, foretells them, and says how far each portal fell. */
export function checkTime(spells: readonly Spell[], range: Range, previous?: TimeCheck | null): TimeCheck {
  const cut = range.to - TIME_POLICY.heldOutDays;
  const fitted = fittedFrom(learnHazards(spells, { from: range.from, to: cut }));
  const portals = new Map<string, Map<TimeTier, Tally>>();
  for (const row of spells) {
    if (row.start > cut || row.end <= cut || !fitted.baseline.has(row.source)) continue;
    const multiplier = fitted.multiplier(row), tier = tierOf(multiplier);
    let stays = 1;
    for (let day = cut + 1; day <= range.to; day++) stays *= 1 - fitted.hazardAt(row, day - row.start, multiplier);
    let tallies = portals.get(row.source);
    if (!tallies) portals.set(row.source, (tallies = new Map()));
    const tally = tallies.get(tier) ?? { n: 0, foretold: 0, observed: 0 };
    tally.n++;
    tally.foretold += 1 - stays;
    if (row.end <= range.to) tally.observed += row.gone;
    tallies.set(tier, tally);
  }
  const checks = [...portals].map(([source, tallies]): PortalCheck => {
    const all: Tally = { n: 0, foretold: 0, observed: 0 };
    for (const tally of tallies.values()) for (const key of ["n", "foretold", "observed"] as const) all[key] += tally[key];
    const tiers = (["fast", "normal", "slow"] as const).flatMap(tier => (tallies.has(tier) ? [{ tier, ...percentages(tallies.get(tier)!) }] : []));
    const whole = percentages(all), weeks = cameTrue(whole), before = previous?.portals.find(portal => portal.source === source);
    const now = { weeks, tiers: weeks && tiers.length === 3 && tiers.every(cameTrue) && tiers.every((row, i) => i === 0 || tiers[i - 1]!.observedPct > row.observedPct) };
    const runs = [now, ...(before?.runs ?? [])].slice(0, TIME_POLICY.runsToChange);
    // A portal near the limit would show its weeks one day and hide them the next.
    const settledOn = (key: "weeks" | "tiers", published: boolean | undefined): boolean =>
      (published === undefined || (runs.length === TIME_POLICY.runsToChange && runs.every(run => run[key] === now[key])) ? now[key] : published);
    const weeksPublishable = settledOn("weeks", before?.weeksPublishable);
    return { source, ...whole, tiers, weeksPublishable, tiersPublishable: weeksPublishable && settledOn("tiers", before?.tiersPublishable), runs };
  });
  return { n: checks.reduce((sum, row) => sum + row.n, 0), heldOutDays: TIME_POLICY.heldOutDays, portals: checks.sort((a, b) => b.n - a.n) };
}

/** `previous`: the check of the last run, so that a portal changes only after several equal ones. */
export function buildTimeModel(spells: readonly Spell[], range: Range, previous?: TimeCheck | null): { model: TimeModel; check: TimeCheck; learned: LearnedTime } {
  const check = checkTime(spells, range, previous), learned = learnHazards(spells, range);
  return { model: timeModelFrom(learned, check), check, learned };
}
