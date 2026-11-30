// Armado de las series que testea el termómetro (spec §4): la mediana diaria de una cohorte de
// `marketseries`, las subcohortes finas de una cohorte agregada y la serie diaria de una cotización.
import type { MarketBedrooms, MarketSeriesDoc, MarketTypeBucket } from "../marketseries/types";
import type { DayValue } from "./types";

/** The cohort's published daily medians; a day without a median (`med: null`) is skipped, never filled. */
export function marketPoints(doc: MarketSeriesDoc): DayValue[] {
  const out: DayValue[] = [];
  for (const p of doc.points ?? []) {
    if (p.med === null || p.med === undefined || !Number.isFinite(p.med)) continue;
    out.push({ d: p.d, v: p.med, n: p.n });
  }
  return out;
}

const FINE_TYPES: readonly MarketTypeBucket[] = ["apartamento", "casa"];
const FINE_BEDS: readonly MarketBedrooms[] = ["0", "1", "2", "3", "4plus"];

/** `alquiler|UYU|todas|any|d:montevideo` → `d:montevideo` (the scope token never holds a "|"). */
const housingToken = (key: string): string => key.split("|").slice(4).join("|");

/**
 * The fine sub-cohorts whose medians compose `parent` (only those present in `all`).
 * - Housing: same vertical, currency and scope token; type ∈ {apartamento, casa} when the parent is
 *   `todas` (else the same type) and bedrooms ∈ {0..3, 4plus} when the parent is `any` (else the
 *   same bucket). A parent with both fixed has none.
 * - Autos: `all` → every model cohort (no year); a model → its model-year cohorts; a year → none.
 */
export function childrenOf(parent: MarketSeriesDoc, all: ReadonlyMap<string, MarketSeriesDoc>): MarketSeriesDoc[] {
  const { dims } = parent;
  if (dims.vertical === "autos") {
    if (dims.scope === "year") return [];
    const out: MarketSeriesDoc[] = [];
    for (const doc of all.values()) {
      if (doc.key === parent.key || doc.dims.vertical !== "autos") continue;
      if (dims.scope === "all" && doc.dims.scope === "model") out.push(doc);
      else if (dims.scope === "model" && doc.dims.scope === "year" && doc.dims.marketSlug === dims.marketSlug) out.push(doc);
    }
    return out;
  }
  const types = dims.propertyType === "todas" ? FINE_TYPES : dims.propertyType ? [dims.propertyType] : [];
  const beds = dims.bedrooms === "any" ? FINE_BEDS : dims.bedrooms ? [dims.bedrooms] : [];
  const token = housingToken(parent.key);
  const out: MarketSeriesDoc[] = [];
  for (const t of types)
    for (const b of beds) {
      const key = `${dims.vertical}|${dims.currency}|${t}|${b}|${token}`;
      const doc = key === parent.key ? undefined : all.get(key);
      if (doc) out.push(doc);
    }
  return out;
}

/**
 * Canonical FX rows → one point per day (the last row of a day wins: BCU emits several), sorted,
 * n = 1. Rows that cannot be a price are ignored (an earlier valid row of the day stays); days
 * without a quote (weekends) stay absent.
 */
export function fxPoints(raw: ReadonlyArray<{ date: string; value: number }>): DayValue[] {
  const byDay = new Map<string, DayValue>();
  for (const r of raw) {
    const d = String(r.date).slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) continue;
    if (!Number.isFinite(r.value) || r.value <= 0) continue;
    byDay.set(d, { d, v: r.value, n: 1 });
  }
  return [...byDay.values()].sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
}
