// Fixtures for the termómetro's assembly tests: marketseries documents built from a day function.
import type {
  MarketBedrooms,
  MarketCohortDims,
  MarketCohortLabels,
  MarketCurrency,
  MarketSeriesDoc,
  MarketSeriesPoint,
  MarketTypeBucket,
} from "../../classes/marketseries/types";

const DAY_MS = 86_400_000;
export const addDays = (d: string, k: number): string => new Date(Date.parse(`${d}T00:00:00Z`) + k * DAY_MS).toISOString().slice(0, 10);

/** marketseries starts on 2026-09-18; 72 daily points end on 2026-11-28. */
export const SERIES_START = "2026-09-18";
export const AS_OF = "2026-11-28";

export interface DayFn {
  (i: number): { med: number | null; n: number } | null;
}

export function points(fn: DayFn, length = 72, start = SERIES_START): MarketSeriesPoint[] {
  const out: MarketSeriesPoint[] = [];
  for (let i = 0; i < length; i += 1) {
    const r = fn(i);
    if (!r) continue;
    out.push({ d: addDays(start, i), n: r.n, p25: null, med: r.med, p75: null, m2: null, w7: null, w30: null, w90: null });
  }
  return out;
}

const NO_LABELS: MarketCohortLabels = { department: null, neighborhood: null, brand: null, model: null };

export function housingDoc(
  vertical: "alquiler" | "venta",
  currency: MarketCurrency,
  propertyType: MarketTypeBucket,
  bedrooms: MarketBedrooms,
  token: string,
  fn: DayFn,
  extra: { labels?: Partial<MarketCohortLabels>; label?: string; length?: number; start?: string } = {},
): MarketSeriesDoc {
  const [kind, department, neighborhood] = token.split(":");
  const scope = kind === "uy" ? "uy" : kind === "d" ? "department" : "neighborhood";
  const dims: MarketCohortDims = {
    vertical,
    currency,
    scope,
    propertyType,
    bedrooms,
    departmentSlug: department ?? null,
    neighborhoodSlug: neighborhood ?? null,
    marketSlug: null,
    year: null,
  };
  const pts = points(fn, extra.length, extra.start);
  return {
    key: `${vertical}|${currency}|${propertyType}|${bedrooms}|${token}`,
    vertical,
    dims,
    labels: { ...NO_LABELS, ...extra.labels },
    label: extra.label ?? token,
    latest: pts[pts.length - 1]!,
    updatedAt: AS_OF,
    points: pts,
  };
}

export function carDoc(token: "all" | `m:${string}` | `m:${string}|y:${number}`, fn: DayFn, labels: Partial<MarketCohortLabels> = {}): MarketSeriesDoc {
  const m = /^m:([^|]+)(?:\|y:(\d{4}))?$/.exec(token);
  const dims: MarketCohortDims = {
    vertical: "autos",
    currency: "USD",
    scope: token === "all" ? "all" : m?.[2] ? "year" : "model",
    propertyType: null,
    bedrooms: null,
    departmentSlug: null,
    neighborhoodSlug: null,
    marketSlug: m?.[1] ?? null,
    year: m?.[2] ? Number(m[2]) : null,
  };
  const pts = points(fn);
  return {
    key: `autos|USD|${token}`,
    vertical: "autos",
    dims,
    labels: { ...NO_LABELS, ...labels },
    label: token,
    latest: pts[pts.length - 1]!,
    updatedAt: AS_OF,
    points: pts,
  };
}

/** Every number reachable in a value is finite (no NaN / ±Infinity anywhere). */
export function deepFinite(value: unknown): boolean {
  if (typeof value === "number") return Number.isFinite(value);
  if (Array.isArray(value)) return value.every(deepFinite);
  if (value && typeof value === "object") return Object.values(value).every(deepFinite);
  return true;
}
