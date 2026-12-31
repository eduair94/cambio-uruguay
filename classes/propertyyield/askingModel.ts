// What a home would ask, estimated from the adverts that look most like it: its monthly rent from the
// rental adverts, and its price from the other homes on sale.
//
// Pure, no network and no database. Two steps, both refitted on every run from the adverts themselves:
//   1. what each feature is worth INSIDE a zone (surface, bedrooms, bathrooms, garage, furnished, brand
//      new), by type of home and region: a ridge regression on the logarithm of what is asked, with
//      every zone measured against its own average, so a dear zone does not make its bathrooms dear;
//   2. the comparable adverts of the zone and of the next streets, each one corrected by those features
//      ("this one has a garage and yours does not"), and weighed by likeness and distance. The estimate
//      is their weighted middle.
// The range is not the spread of the comparables: it is calibrated on adverts whose figure is known,
// estimated with their own advert and its copies hidden (`measure`), so that it holds what they ask
// eight times out of ten. Measurements, and what was tried and left out: docs/app/PROPERTY_YIELD.md.
import { flatten } from "../rentals/normalize";
import type { HousingType, YieldScope } from "./types";

export const ASKING_POLICY = Object.freeze({
  /** Comparables that enter one estimate, the most alike first. */
  neighbours: 40,
  minimum: { barrio: 6, localidad: 8, departamento: 10 } as Record<YieldScope, number>,
  minimumSellers: 3,
  /** Homes of another neighbourhood count when both adverts have a point and it is this close. */
  nearKm: 1,
  /** How fast the weight falls: kilometres, share of the surface, one bedroom more or less. */
  distanceScale: 0.5,
  areaScale: 0.15,
  bedroomScale: 1,
  /** Stand-ins when one of the two adverts gives no point, or no surface. */
  unknownKm: 0.7,
  unknownArea: 0.4,
  /** A comparable whose corrected figure is three times another's is a typo or another kind of home. */
  outlier: 1.1,
  bedroomsCap: 5,
  /** Adverts a type and region needs before its own feature values are trusted. */
  minimumFit: 300,
  /** The published range holds what is asked this share of the time. */
  coverage: 0.8,
});

/** Departments too varied to be one zone: there the department never stands in for a neighbourhood. */
export const DIVERSE_DEPARTMENTS: ReadonlySet<string> = new Set(["montevideo", "maldonado", "canelones", "rocha", "colonia"]);
/** Regions with enough adverts for their own feature values; the rest of the country shares one. */
const REGIONS = new Set(["montevideo", "maldonado", "canelones"]);

export interface HomeFeatures {
  department: string;
  locality: string;
  neighborhood: string;
  propertyType: HousingType;
  bedrooms: number;
  bathrooms: number | null;
  areaM2: number | null;
  garage: boolean;
  furnished: boolean;
  brandNew: boolean;
  point: { lat: number; lng: number } | null;
}

export interface AskingObservation extends HomeFeatures {
  /** One home, whichever portals list it. */
  id: string;
  seller: string;
  askUsd: number;
  /** Zones where this advert counts as a comparable. */
  scopes: Partial<Record<YieldScope, string>>;
}

export interface AskingComparable {
  id: string;
  /** What this home would ask with the subject's features. */
  adjustedUsd: number;
  weight: number;
}

export interface AskingEstimate {
  usd: number;
  lowUsd: number;
  highUsd: number;
  n: number;
  scope: YieldScope;
  /** Half the middle spread of the corrected comparables, in logarithm: the raw uncertainty. */
  spread: number;
  /** Median error, in percent, of the known adverts whose comparables disagreed this much; null before `measure`. */
  errorPct: number | null;
  /** How many equally alike comparables these weigh like: forty distant ones are worth a few. */
  effectiveN: number;
  /** Surface of the comparables that give one, by weight: an estimate far from it is an extrapolation. */
  typicalAreaM2: number | null;
  comparables: AskingComparable[];
}

const FEATURES = 13;
const GARAGE = /garaj|garag|cochera/i;
const NO_GARAGE = /(?:\bsin|\bno (?:tiene|incluye|posee|cuenta con|dispone de|hay))\s+(?:garaj|garag|cochera)|(?:garaj|garag|cochera)\w*\s+(?:opcional|aparte|no inclu)|(?:opci[oó]n(?:al)?|posibilidad)\s+(?:(?:a|de)\s+)?(?:(?:alquilar|comprar|compra|alquiler)\s+(?:de\s+)?)?(?:garaj|garag|cochera)/i;
const FURNISHED = /(?<!cocina\s)(?<!ba[ñn]o\s)\b(?:amoblad|amueblad)/i;
/** The home, not its kitchen: "cocina a estrenar", "muebles y pisos a estrenar". */
const BRAND_NEW = /(?<!\b(?:cocinas?|pisos?|muebles|ba[ñn]os?|placares?|aberturas|techos?|aires?|electrodom[eé]sticos)\s)\ba estrenar\b|\bestrena\b/i;

export const saysGarage = (text: string): boolean => GARAGE.test(text) && !NO_GARAGE.test(text);
export const saysFurnished = (text: string): boolean => FURNISHED.test(text) && !/sin (?:amoblar|amueblar|muebles)/i.test(text);
export const saysBrandNew = (text: string): boolean => BRAND_NEW.test(text);

/** Same home under another portal or another agency: same place, rooms, surface and price. */
export const copyKey = (row: AskingObservation): string =>
  [flatten(row.department), row.propertyType, row.bedrooms, Math.round(row.askUsd), row.areaM2 === null ? `?${flatten(row.neighborhood)}` : Math.round(row.areaM2)].join("|");

const usableArea = (value: number | null): number | null => value !== null && value >= 15 && value <= 2000 ? value : null;

function kilometres(a: { lat: number; lng: number }, b: { lat: number; lng: number }): number {
  const north = (a.lat - b.lat) * 111.2, east = (a.lng - b.lng) * 91.5;
  return Math.sqrt(north * north + east * east);
}

function weightedQuantile(sorted: readonly { value: number; weight: number }[], p: number): number {
  const total = sorted.reduce((sum, item) => sum + item.weight, 0);
  let before = 0, previous: { at: number; value: number } | null = null;
  for (const item of sorted) {
    const at = (before + item.weight / 2) / total;
    if (at >= p) {
      if (!previous || at === previous.at) return item.value;
      return previous.value + (item.value - previous.value) * (p - previous.at) / (at - previous.at);
    }
    previous = { at, value: item.value };
    before += item.weight;
  }
  return sorted.at(-1)!.value;
}

/** Gauss elimination with pivoting: thirteen unknowns, always regular because of the ridge. */
function solve(matrix: number[][], vector: number[]): number[] {
  const size = vector.length, a = matrix.map((row, index) => [...row, vector[index]!]);
  for (let column = 0; column < size; column++) {
    let pivot = column;
    for (let row = column + 1; row < size; row++) if (Math.abs(a[row]![column]!) > Math.abs(a[pivot]![column]!)) pivot = row;
    [a[column], a[pivot]] = [a[pivot]!, a[column]!];
    for (let row = column + 1; row < size; row++) {
      const factor = a[row]![column]! / a[column]![column]!;
      if (factor) for (let k = column; k <= size; k++) a[row]![k]! -= factor * a[column]![k]!;
    }
  }
  const result = new Array<number>(size).fill(0);
  for (let row = size - 1; row >= 0; row--) {
    let value = a[row]![size]!;
    for (let k = row + 1; k < size; k++) value -= a[row]![k]! * result[k]!;
    result[row] = value / a[row]![row]!;
  }
  return result;
}

interface Slopes { values: number[]; medianLogArea: number }
interface Point {
  row: AskingObservation;
  logAsk: number;
  logArea: number | null;
  /** Log figure without what its own features are worth. */
  bare: number;
  copy: string;
  seller: string;
}

export interface EstimateOptions { hidden?: (row: { id: string; copy: string; seller: string; askUsd: number }) => boolean }

/** What a model took from every advert, enough to estimate one home later from the adverts of its zone alone. */
export interface LearnedAsking {
  slopes: { key: string; values: number[]; medianLogArea: number }[];
  calibration: CalibrationStep[];
}

export interface AskingModel {
  size: number;
  /** The adverts it compares with: one per home and copy. */
  observations: AskingObservation[];
  /** After `measure`, with its range. */
  learned(): LearnedAsking;
  estimate(home: HomeFeatures, scopes: Partial<Record<YieldScope, string>>, options?: EstimateOptions): AskingEstimate | null;
  /** Estimates adverts whose figure is known with their own advert hidden, and sets the published range. */
  measure(sample: number, options?: { hideSeller?: boolean }): AskingAccuracy;
}

export interface AskingAccuracy {
  rows: KnownAsk[];
  /** Adverts estimated, and the share of the sample that had enough comparables. */
  n: number;
  coveragePct: number;
  medianErrorPct: number | null;
  /** Share of the estimates less than a fifth away from what the advert asks. */
  within20Pct: number | null;
  /** Share inside the range, on the half of the sample that did not set it. */
  rangeHoldsPct: number | null;
}

/** One advert whose figure is known, against its own estimate. */
export interface KnownAsk { id: string; department: string; propertyType: HousingType; bedrooms: number; askUsd: number; estimate: AskingEstimate | null }

const region = (department: string): string => REGIONS.has(flatten(department)) ? flatten(department) : "resto";
const median = (values: number[]): number => { const sorted = [...values].sort((a, b) => a - b); return sorted[Math.floor(sorted.length / 2)] ?? NaN; };

function vector(home: HomeFeatures, logArea: number | null, medianLogArea: number): number[] {
  const values = new Array<number>(FEATURES).fill(0);
  values[0] = logArea ?? medianLogArea;
  values[1] = logArea === null ? 1 : 0;
  values[2 + Math.min(home.bedrooms, ASKING_POLICY.bedroomsCap)] = 1;
  values[8] = home.bathrooms === null ? 0 : Math.log(Math.min(5, Math.max(1, home.bathrooms)));
  values[9] = home.bathrooms === null ? 1 : 0;
  values[10] = home.garage ? 1 : 0;
  values[11] = home.furnished ? 1 : 0;
  values[12] = home.brandNew ? 1 : 0;
  return values;
}

const dot = (a: readonly number[], b: readonly number[]): number => { let sum = 0; for (let i = 0; i < a.length; i++) sum += a[i]! * b[i]!; return sum; };

function fit(points: readonly Point[]): Slopes | null {
  const zones = new Map<string, Point[]>();
  for (const point of points) {
    const zone = `${flatten(point.row.department)}|${flatten(point.row.neighborhood || point.row.locality)}`;
    push(zones, zone, point);
  }
  const areas = points.map(point => point.logArea).filter((value): value is number => value !== null);
  const medianLogArea = areas.length ? median(areas) : Math.log(60);
  const x: number[][] = [], y: number[] = [];
  for (const members of zones.values()) {
    if (members.length < 4) continue;
    const rooms = new Map<number, number[]>();
    for (const member of members) push(rooms, member.row.bedrooms, member.logAsk);
    const typical = new Map([...rooms].map(([bedrooms, values]) => [bedrooms, median(values)]));
    const kept = members.filter(member => Math.abs(member.logAsk - typical.get(member.row.bedrooms)!) < ASKING_POLICY.outlier);
    if (kept.length < 4) continue;
    const rows = kept.map(member => vector(member.row, member.logArea, medianLogArea));
    const mean = rows[0]!.map((_, column) => rows.reduce((sum, row) => sum + row[column]!, 0) / rows.length);
    const meanAsk = kept.reduce((sum, member) => sum + member.logAsk, 0) / kept.length;
    rows.forEach((row, index) => { x.push(row.map((value, column) => value - mean[column]!)); y.push(kept[index]!.logAsk - meanAsk); });
  }
  if (x.length < ASKING_POLICY.minimumFit) return null;
  let weights = new Array<number>(x.length).fill(1), values: number[] = [];
  // Huber: a figure typed with one digit less weighs little instead of pulling the whole zone.
  for (let round = 0; round < 6; round++) {
    const matrix = Array.from({ length: FEATURES }, () => new Array<number>(FEATURES).fill(0)), target = new Array<number>(FEATURES).fill(0);
    for (let i = 0; i < x.length; i++) {
      const row = x[i]!, weight = weights[i]!;
      for (let a = 0; a < FEATURES; a++) {
        if (!row[a]) continue;
        target[a]! += weight * row[a]! * y[i]!;
        for (let b = 0; b < FEATURES; b++) matrix[a]![b]! += weight * row[a]! * row[b]!;
      }
    }
    for (let a = 0; a < FEATURES; a++) matrix[a]![a]! += 3;
    values = solve(matrix, target);
    const errors = x.map((row, index) => Math.abs(y[index]! - dot(row, values)));
    const limit = Math.max(1e-6, 1.9 * median(errors));
    weights = errors.map(error => error <= limit ? 1 : limit / error);
  }
  return { values, medianLogArea };
}

const CELL = 0.01;
const cellOf = (value: number) => Math.floor(value / CELL);
/** One number per map cell: Uruguay fits in 600 by 600. */
const cellId = (lat: number, lng: number) => lat * 100_000 + lng;
/** Cells to each side that `nearKm` can reach (a degree of longitude is the shorter one here). */
const REACH = Math.ceil(ASKING_POLICY.nearKm / (CELL * 91.5));

/** The `limit` cheapest, kept in order while they arrive: a zone has thousands and forty matter. */
class Nearest {
  readonly items: { point: Point; cost: number }[] = [];
  /** `oncePerCopy`: the same home listed under two neighbouring barrios is one opinion, its nearest one. */
  constructor(private readonly limit: number, private readonly oncePerCopy: boolean) {}
  admits(cost: number): boolean { return this.items.length < this.limit || cost <= this.items[this.items.length - 1]!.cost; }
  add(point: Point, cost: number): void {
    const twin = this.oncePerCopy ? this.items.findIndex(item => item.point.copy === point.copy) : -1;
    if (twin >= 0) {
      const kept = this.items[twin]!;
      if (kept.cost < cost || (kept.cost === cost && kept.point.row.id <= point.row.id)) return;
      this.items.splice(twin, 1);
    }
    let at = this.items.length;
    while (at > 0 && (this.items[at - 1]!.cost > cost || (this.items[at - 1]!.cost === cost && this.items[at - 1]!.point.row.id > point.row.id))) at--;
    this.items.splice(at, 0, { point, cost });
    if (this.items.length > this.limit) this.items.pop();
  }
}

/** The homes of one zone, type and bedrooms, by surface: a search starts at the subject's and stops early. */
interface Shelf { sized: Point[]; unsized: Point[] }

function place<K>(map: Map<K, Shelf>, key: K, point: Point): void {
  let shelf = map.get(key);
  if (!shelf) map.set(key, shelf = { sized: [], unsized: [] });
  (point.logArea === null ? shelf.unsized : shelf.sized).push(point);
}

/** First position whose surface is not smaller than `logArea`. */
function firstFrom(sized: readonly Point[], logArea: number): number {
  let low = 0, high = sized.length;
  while (low < high) {
    const middle = (low + high) >> 1;
    if (sized[middle]!.logArea! < logArea) low = middle + 1; else high = middle;
  }
  return low;
}

function push<K, T>(map: Map<K, T[]>, key: K, value: T): void {
  const list = map.get(key);
  if (list) list.push(value); else map.set(key, [value]);
}

/** `learned`: what a model of the whole country took; without it, it is fitted on these adverts. */
export function buildAskingModel(observations: readonly AskingObservation[], learned?: LearnedAsking): AskingModel {
  // One observation per home and per copy: a flat that four agencies list is one opinion of its price.
  const seen = new Set<string>(), points: Point[] = [];
  for (const row of observations) {
    if (!(row.askUsd > 0) || !Object.values(row.scopes).some(Boolean)) continue;
    const copy = copyKey(row), unique = `${copy}|${flatten(row.neighborhood)}`;
    if (seen.has(unique)) continue;
    seen.add(unique);
    const area = usableArea(row.areaM2);
    points.push({ row, logAsk: Math.log(row.askUsd), logArea: area === null ? null : Math.log(area), bare: 0, copy, seller: flatten(row.seller) });
  }
  const groups = new Map<string, Point[]>();
  if (!learned) for (const point of points) for (const key of [`${point.row.propertyType}|${region(point.row.department)}`, point.row.propertyType]) {
    push(groups, key, point);
  }
  const slopes = new Map<string, Slopes | null>(learned ? learned.slopes.map(({ key, ...own }) => [key, own]) : [...groups].map(([key, members]) => [key, fit(members)]));
  const slopesOf = (home: HomeFeatures): Slopes | null =>
    slopes.get(`${home.propertyType}|${region(home.department)}`) || slopes.get(home.propertyType) || null;
  const worth = (home: HomeFeatures, logArea: number | null): number => {
    const own = slopesOf(home);
    return own ? dot(vector(home, logArea, own.medianLogArea), own.values) : 0;
  };
  // By zone or map cell, type AND bedrooms: a home only meets the ones with a bedroom more or less.
  const byZone = new Map<string, Shelf>(), byCell = new Map<string, Map<number, Shelf>>();
  for (const point of points) {
    const { row } = point, kind = `${row.propertyType}|${row.bedrooms}`;
    point.bare = point.logAsk - worth(row, point.logArea);
    for (const zone of Object.values(row.scopes)) if (zone) place(byZone, `${zone}|${kind}`, point);
    if (row.point && row.scopes.barrio) {
      if (!byCell.has(kind)) byCell.set(kind, new Map());
      place(byCell.get(kind)!, cellId(cellOf(row.point.lat), cellOf(row.point.lng)), point);
    }
  }
  for (const shelves of [byZone, ...byCell.values()]) for (const { sized } of shelves.values()) sized.sort((a, b) => a.logArea! - b.logArea!);
  /** Range and expected error by how much the comparables disagree; set by `measure`. 2 is a cautious start. */
  let calibration: CalibrationStep[] = learned?.calibration ?? [{ upTo: Infinity, factor: 2, errorPct: null }];

  const estimate: AskingModel["estimate"] = (home, scopes, options = {}) => {
    const area = usableArea(home.areaM2), logArea = area === null ? null : Math.log(area);
    for (const scope of ["barrio", "localidad", "departamento"] as const) {
      const zone = scopes[scope];
      if (!zone) continue;
      const own = worth(home, logArea), nearest = new Nearest(ASKING_POLICY.neighbours, scope === "barrio");
      const consider = (point: Point, unlike: number, elsewhere: boolean) => {
        // The cells also hold the homes of the zone itself, already offered.
        if (elsewhere && point.row.scopes.barrio === zone) return;
        const km = home.point && point.row.point ? kilometres(home.point, point.row.point) : ASKING_POLICY.unknownKm;
        if (elsewhere && km > ASKING_POLICY.nearKm) return;
        const cost = unlike + km / ASKING_POLICY.distanceScale;
        if (!nearest.admits(cost) || options.hidden?.({ id: point.row.id, copy: point.copy, seller: point.seller, askUsd: point.row.askUsd })) return;
        nearest.add(point, cost);
      };
      const offer = (shelf: Shelf | undefined, rooms: number, elsewhere: boolean) => {
        if (!shelf) return;
        const { sized, unsized } = shelf, other = rooms / ASKING_POLICY.bedroomScale;
        const unknown = other + ASKING_POLICY.unknownArea / ASKING_POLICY.areaScale;
        if (logArea === null) {
          for (const point of sized) consider(point, unknown, elsewhere);
        } else {
          // Outwards from its own surface: past the first one too unlike, the rest are more so.
          const start = firstFrom(sized, logArea);
          const unlike = (at: number) => other + Math.abs(sized[at]!.logArea! - logArea) / ASKING_POLICY.areaScale;
          for (let at = start; at < sized.length && nearest.admits(unlike(at)); at++) consider(sized[at]!, unlike(at), elsewhere);
          for (let at = start - 1; at >= 0 && nearest.admits(unlike(at)); at--) consider(sized[at]!, unlike(at), elsewhere);
        }
        if (nearest.admits(unknown)) for (const point of unsized) consider(point, unknown, elsewhere);
      };
      // A bedroom more or less only counts when there is a measured value to correct it with.
      const reachRooms = slopesOf(home) ? 1 : 0;
      for (const bedrooms of reachRooms ? [home.bedrooms, home.bedrooms - 1, home.bedrooms + 1] : [home.bedrooms]) {
        const rooms = Math.abs(bedrooms - home.bedrooms), kind = `${home.propertyType}|${bedrooms}`;
        offer(byZone.get(`${zone}|${kind}`), rooms, false);
        if (scope !== "barrio" || !home.point) continue;
        const cells = byCell.get(kind), lat = cellOf(home.point.lat), lng = cellOf(home.point.lng);
        for (let a = -REACH; cells && a <= REACH; a++) for (let b = -REACH; b <= REACH; b++) offer(cells.get(cellId(lat + a, lng + b)), rooms, true);
      }
      // Against the closest one: a pin far from its own zone would leave every weight at zero.
      const closest = Math.min(...nearest.items.map(item => item.cost));
      const top = nearest.items.map(({ point, cost }) => ({ point, weight: Math.exp(closest - cost), value: point.bare + own })).sort((a, b) => a.value - b.value);
      if (top.length < ASKING_POLICY.minimum[scope]) continue;
      const middle = weightedQuantile(top, 0.5);
      const kept = top.filter(item => Math.abs(item.value - middle) < ASKING_POLICY.outlier);
      const named = new Set(kept.map(item => item.point.seller).filter(name => name && !UNNAMED.has(name)));
      const anonymous = kept.filter(item => !item.point.seller || UNNAMED.has(item.point.seller)).length;
      if (kept.length < ASKING_POLICY.minimum[scope] || named.size + anonymous < ASKING_POLICY.minimumSellers) continue;
      // The mean of three middle points moves less than one: a few round prices make steps.
      const center = (weightedQuantile(kept, 0.4) + weightedQuantile(kept, 0.5) + weightedQuantile(kept, 0.6)) / 3;
      const spread = Math.max(0.05, (weightedQuantile(kept, 0.8) - weightedQuantile(kept, 0.2)) / 2);
      const step = calibration.find(item => spread <= item.upTo)!, half = spread * step.factor;
      const surfaces = kept.flatMap(({ point, weight }) => point.logArea === null ? [] : [{ value: point.logArea, weight }]).sort((a, b) => a.value - b.value);
      const total = kept.reduce((sum, item) => sum + item.weight, 0);
      return {
        usd: Math.exp(center), lowUsd: Math.exp(center - half), highUsd: Math.exp(center + half), n: kept.length, scope, spread, errorPct: step.errorPct,
        typicalAreaM2: surfaces.length >= 3 ? Math.exp(weightedQuantile(surfaces, 0.5)) : null,
        effectiveN: total * total / kept.reduce((sum, item) => sum + item.weight * item.weight, 0),
        comparables: [...kept].sort((a, b) => b.weight - a.weight)
          .map(item => ({ id: item.point.row.id, adjustedUsd: Math.exp(item.value), weight: item.weight })),
      };
    }
    return null;
  };

  const measure: AskingModel["measure"] = (sample, { hideSeller = false } = {}) => {
    const step = Math.max(1, points.length / Math.max(1, sample)), rows: KnownAsk[] = [];
    for (let at = 0; at < points.length; at += step) {
      const point = points[Math.floor(at)]!, { row } = point;
      const result = estimate(row, row.scopes, { hidden: other => other.id === row.id || other.copy === point.copy ||
        (hideSeller && !!point.seller && !UNNAMED.has(point.seller) && other.seller === point.seller) });
      rows.push({ id: row.id, department: row.department, propertyType: row.propertyType, bedrooms: row.bedrooms, askUsd: row.askUsd, estimate: result });
    }
    const known = rows.filter(item => item.estimate), errors = known.map(item => Math.abs(item.estimate!.usd / item.askUsd - 1));
    // The range is judged on adverts that did not set it, then set again with all of them.
    const half = calibrate(known.filter((_, index) => index % 2 === 0));
    const judged = half ? known.filter((_, index) => index % 2 === 1).filter(item =>
      Math.abs(Math.log(item.askUsd / item.estimate!.usd)) <= item.estimate!.spread * half.find(step => item.estimate!.spread <= step.upTo)!.factor).length : 0;
    calibration = calibrate(known) || calibration;
    const share = (count: number, of: number) => of ? Math.round(1000 * count / of) / 10 : null;
    return {
      rows, n: known.length, coveragePct: share(known.length, rows.length) ?? 0,
      medianErrorPct: errors.length ? Math.round(1000 * median(errors)) / 10 : null,
      within20Pct: share(errors.filter(error => error < 0.2).length, errors.length),
      rangeHoldsPct: half ? share(judged, Math.floor(known.length / 2)) : null,
    };
  };
  return {
    size: points.length, observations: points.map(point => point.row), estimate, measure,
    learned: () => ({ slopes: [...slopes].flatMap(([key, own]) => (own ? [{ key, ...own }] : [])), calibration }),
  };
}

const UNNAMED = new Set(["mercado libre", "facebook", "particular"]);

export interface CalibrationStep { upTo: number; factor: number; errorPct: number | null }

/** In fifths of spread: the factor that makes the range hold `coverage` of the known adverts, and their median error. */
function calibrate(rows: readonly KnownAsk[]): CalibrationStep[] | null {
  const known = rows.flatMap(({ askUsd, estimate }) => estimate
    ? [{ spread: estimate.spread, error: Math.abs(Math.log(askUsd / estimate.usd)), share: Math.abs(estimate.usd / askUsd - 1) }] : [])
    .sort((a, b) => a.spread - b.spread);
  if (known.length < 200) return null;
  const parts = 5;
  return Array.from({ length: parts }, (_, part) => {
    const slice = known.slice(Math.floor(known.length * part / parts), Math.floor(known.length * (part + 1) / parts));
    const ratios = slice.map(item => item.error / item.spread).sort((a, b) => a - b);
    return {
      upTo: part === parts - 1 ? Infinity : slice.at(-1)!.spread,
      factor: ratios[Math.min(ratios.length - 1, Math.ceil(ratios.length * ASKING_POLICY.coverage))]!,
      errorPct: Math.round(100 * median(slice.map(item => item.share))),
    };
  });
}
