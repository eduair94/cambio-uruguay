// Armado del termómetro (spec §4–§5), puro: de las series de `marketseries` y las cotizaciones a un
// documento por serie con el veredicto de cada ventana, el último cambio de régimen y el veredicto
// publicado (con histéresis contra la corrida anterior), más el resumen de la portada.
//
// - Una cohorte agregada (con subcohortes finas en `childrenOf`) se testea sobre la mediana ajustada
//   por composición, SALVO que el día base de esa mezcla las subcohortes presentes sumen menos del
//   70 % de los avisos de la propia cohorte: entonces la mezcla describiría a una parte con el nombre
//   del todo (subcohortes ausentes toda la ventana no las ve `mixAdjusted`) y se usa la mediana
//   propia. `basis` dice cuál fue.
// - Una ventana sólo existe cuando la serie ya la abarca ("90 días cuando haya 90 días"): una serie
//   de 72 días tiene 30 y 60, no un "90" con 72 puntos que pasaría la cobertura del 80 %.
// - Benjamini-Hochberg por familia (mercado, ventana): todas las cohortes de alquiler a 60 días son
//   una familia; las cuatro cotizaciones a 90 días, otra.
// - Ninguna cifra no finita llega a un documento: una ventana con p o ritmo no finitos (o un ritmo
//   absurdo, > TREND_RATE_CAP) queda no elegible, y un régimen con ritmos así se descarta.
import { mixAdjusted, mixBaseDay } from "./composition";
import { childrenOf, marketPoints } from "./series";
import { emptyCountsByVertical } from "./report";
import {
  FX_TREND_WINDOWS,
  MARKET_TREND_WINDOWS,
  TREND_HISTORY_MAX,
  TREND_MIX_MIN_WEIGHT,
  TREND_MOVERS_MAX,
  TREND_RATE_CAP,
  type DayValue,
  type MarketTrendDoc,
  type MarketTrendSummary,
  type MoverRow,
  type RegimeChange,
  type TrendBasis,
  type TrendLink,
  type TrendVertical,
  type WindowResult,
} from "./types";
import { advancePublished, applyFdr, detectRegime, evaluateWindow, windowSlice, type TrendKind } from "./verdict";
import type { MarketSeriesDoc } from "../marketseries/types";

export interface BuildTrendsInput {
  marketDocs: readonly MarketSeriesDoc[];
  /** Canonical daily FX points by currency code (already `fxPoints`). */
  fx: Readonly<Record<string, readonly DayValue[]>>;
  previous: ReadonlyMap<string, MarketTrendDoc>;
  /** Day of the run (YYYY-MM-DD); nothing after it is read. */
  asOf: string;
  /** Summary timestamp; defaults to `asOf`. */
  generatedAt?: string;
  latestReport?: string | null;
}

export const FX_LABELS: Readonly<Record<string, string>> = { USD: "Dólar", EUR: "Euro", BRL: "Real", ARS: "Peso argentino" };
const FX_ORDER = ["USD", "EUR", "BRL", "ARS"];
export const FX_PRIMARY_WINDOW = 90;
/** The last regime change is looked for in the last year only (PELT cost grows with the series). */
export const TREND_REGIME_LOOKBACK_DAYS = 365;
/** An FX series "spans" a window if its first quote is at most this many days after the window start (weekends, holidays). */
const FX_SPAN_SLACK_DAYS = 5;
/** The year percentile of a quote needs the series to start at least this many days before `asOf`. */
export const FX_YEAR_MIN_SPAN_DAYS = 330;

const DAY_MS = 86_400_000;
const addDays = (d: string, k: number): string => new Date(Date.parse(`${d}T00:00:00Z`) + k * DAY_MS).toISOString().slice(0, 10);
const windowStart = (asOf: string, days: number): string => addDays(asOf, -(days - 1));
const maxDay = (a: string, b: string): string => (a > b ? a : b);

type PreWindow = Omit<WindowResult, "q">;

interface Draft {
  key: string;
  vertical: TrendVertical;
  kind: TrendKind;
  label: string;
  labels: MarketTrendDoc["labels"];
  dims: MarketTrendDoc["dims"];
  currency: string;
  link: TrendLink;
  windows: Record<string, PreWindow>;
  series: Record<string, { points: DayValue[]; basis: TrendBasis }>;
  fallback: DayValue;
  regime: RegimeChange | null;
  fx?: MarketTrendDoc["fx"] | null;
  primaryWindow: number;
}

// ---------------------------------------------------------------- labels and links

const BEDS_LABEL: Record<string, string> = {
  any: "",
  "0": " monoambiente",
  "1": " de 1 dormitorio",
  "2": " de 2 dormitorios",
  "3": " de 3 dormitorios",
  "4plus": " de 4 o más dormitorios",
};

/** Headline subject for a cohort: "Alquileres de 2 dormitorios en Pocitos", "Toyota Hilux 2018 usados". */
export function trendLabel(doc: MarketSeriesDoc): string {
  const { dims, labels } = doc;
  if (dims.vertical === "autos") {
    if (dims.scope === "all") return "Autos usados";
    const name = [labels.brand, labels.model].filter(Boolean).join(" ") || dims.marketSlug || doc.label;
    return dims.scope === "year" && dims.year ? `${name} ${dims.year} usados` : `${name} usados`;
  }
  const beds = BEDS_LABEL[dims.bedrooms ?? "any"] ?? "";
  const type = dims.propertyType ?? "todas";
  // "Alquileres monoambiente" / "Viviendas monoambiente en venta" no se leen: sin tipo, el
  // monoambiente ES el sujeto ("Alquileres de monoambientes", "Monoambientes en venta").
  const studio = dims.bedrooms === "0" && type === "todas";
  const subject =
    dims.vertical === "alquiler"
      ? studio
        ? "Alquileres de monoambientes"
        : type === "todas"
          ? `Alquileres${beds}`
          : `Alquileres de ${type === "apartamento" ? "apartamentos" : "casas"}${beds}`
      : studio
        ? "Monoambientes en venta"
        : `${type === "todas" ? "Viviendas" : type === "apartamento" ? "Apartamentos" : "Casas"}${beds} en venta`;
  const department = labels.department ?? dims.departmentSlug ?? "";
  const place =
    dims.scope === "neighborhood"
      ? `${labels.neighborhood ?? dims.neighborhoodSlug ?? ""}${dims.departmentSlug === "montevideo" ? "" : `, ${department}`}`
      : dims.scope === "department"
        ? department
        : "Uruguay";
  const currency = dims.vertical === "alquiler" && dims.currency === "USD" ? " (en dólares)" : dims.vertical === "venta" && dims.currency === "UYU" ? " (en pesos)" : "";
  return `${subject} en ${place}${currency}`;
}

function marketLink(doc: MarketSeriesDoc): TrendLink {
  const { dims, labels } = doc;
  if (dims.vertical === "autos") {
    if (dims.scope === "all" || !dims.marketSlug) return { kind: "evolucion", vertical: "autos" };
    return { kind: "modelo", slug: dims.marketSlug };
  }
  // Sólo el alquiler tiene página de barrio (/alquiler/<dep>/<barrio>); una serie de venta de un
  // barrio enlaza a la evolución de viviendas, que la filtra por zona.
  if (dims.scope === "neighborhood" && dims.vertical === "alquiler")
    return {
      kind: "barrio",
      department: labels.department ?? dims.departmentSlug ?? "",
      neighborhood: labels.neighborhood ?? dims.neighborhoodSlug ?? "",
    };
  return { kind: "evolucion", vertical: dims.vertical };
}

// ---------------------------------------------------------------- number guards

/** A window whose numbers cannot be stored honestly is kept, ineligible, with finite numbers. */
function guardWindow(w: PreWindow): PreWindow {
  const rateOk = Number.isFinite(w.ratePerMonth) && w.ratePerMonth <= TREND_RATE_CAP;
  if (rateOk && Number.isFinite(w.p)) return w;
  const rate = Number.isNaN(w.ratePerMonth) ? 0 : Math.max(-1, Math.min(TREND_RATE_CAP, w.ratePerMonth));
  return { ...w, ratePerMonth: rate, p: 1, eligible: false, reason: w.reason ?? "sample" };
}

const finiteRate = (r: number): boolean => Number.isFinite(r) && Math.abs(r) <= TREND_RATE_CAP;

function guardRegime(r: RegimeChange | null): RegimeChange | null {
  return r && finiteRate(r.rateBefore) && finiteRate(r.rateAfter) ? r : null;
}

// ---------------------------------------------------------------- market series

/**
 * Mix-adjusted points of an aggregate over [from, to], or null when the parent's own median must be
 * used: no base day, the parent has no listings that day, the children present that day hold less
 * than TREND_MIX_MIN_WEIGHT of them, or the mix has no point.
 */
function guardedMix(
  parent: MarketSeriesDoc,
  children: ReadonlyArray<{ key: string; points: DayValue[] }>,
  from: string,
  to: string,
): DayValue[] | null {
  const base = mixBaseDay(children, from, to);
  if (base === null) return null;
  const parentN = parent.points.find((p) => p.d === base)?.n;
  if (!(typeof parentN === "number" && parentN > 0)) return null;
  let childrenN = 0;
  for (const c of children) {
    const p = c.points.find((x) => x.d === base);
    if (p && Number.isFinite(p.v) && p.v > 0 && Number.isFinite(p.n) && p.n > 0) childrenN += p.n;
  }
  if (childrenN < TREND_MIX_MIN_WEIGHT * parentN) return null;
  const mixed = mixAdjusted(children, from, to);
  return mixed.length ? mixed : null;
}

function marketDraft(doc: MarketSeriesDoc, all: ReadonlyMap<string, MarketSeriesDoc>, pointsOf: (d: MarketSeriesDoc) => DayValue[], asOf: string): Draft | null {
  const own = pointsOf(doc).filter((p) => p.d <= asOf);
  if (!own.length) return null;
  let trackingStart = own[0]!.d;
  for (const p of doc.points ?? []) if (p.d < trackingStart) trackingStart = p.d;
  const children = childrenOf(doc, all).map((c) => ({ key: c.key, points: pointsOf(c) }));
  const seriesFor = (from: string): { points: DayValue[]; basis: TrendBasis } => {
    const mixed = children.length ? guardedMix(doc, children, from, asOf) : null;
    return mixed ? { points: mixed, basis: "mix-adjusted" } : { points: own.filter((p) => p.d >= from), basis: "median" };
  };

  const windows: Record<string, PreWindow> = {};
  const series: Draft["series"] = {};
  for (const days of MARKET_TREND_WINDOWS) {
    const from = windowStart(asOf, days);
    if (trackingStart > from) continue;
    const s = seriesFor(from);
    series[String(days)] = s;
    windows[String(days)] = guardWindow(evaluateWindow(windowSlice(s.points, days, asOf), days, "market"));
  }
  const present = Object.values(windows).map((w) => w.days);
  if (!present.length) return null;
  const eligible = Object.values(windows).filter((w) => w.eligible).map((w) => w.days);
  const primaryWindow = Math.max(...(eligible.length ? eligible : present));

  return {
    key: doc.key,
    vertical: doc.vertical,
    kind: "market",
    label: trendLabel(doc),
    labels: doc.labels ?? null,
    dims: doc.dims,
    currency: doc.dims.currency,
    link: marketLink(doc),
    windows,
    series,
    fallback: own[own.length - 1]!,
    regime: guardRegime(detectRegime(seriesFor(maxDay(trackingStart, windowStart(asOf, TREND_REGIME_LOOKBACK_DAYS))).points, "market")),
    primaryWindow,
  };
}

// ---------------------------------------------------------------- FX

/**
 * Percent (0–100, integer) of the last 365 days' quotes at or below today's; plus that year's range.
 * Null when the series does not reach back FX_YEAR_MIN_SPAN_DAYS before `asOf` (a "percentile in the
 * last year" over four months of quotes would be a different, flattering number) or when the last
 * year holds no quote at all.
 */
export function yearPosition(points: readonly DayValue[], asOf: string): NonNullable<MarketTrendDoc["fx"]> | null {
  if (!points.length || points[0]!.d > addDays(asOf, -FX_YEAR_MIN_SPAN_DAYS)) return null;
  const year = windowSlice(points, 365, asOf);
  if (!year.length) return null;
  const today = year[year.length - 1]!.v;
  let below = 0;
  let min = Infinity;
  let max = -Infinity;
  for (const p of year) {
    if (p.v <= today) below += 1;
    if (p.v < min) min = p.v;
    if (p.v > max) max = p.v;
  }
  return { percentile1y: Math.round((100 * below) / year.length), min1y: min, max1y: max };
}

function fxDraft(code: string, raw: readonly DayValue[], asOf: string): Draft | null {
  const pts = raw.filter((p) => p.d <= asOf && Number.isFinite(p.v) && p.v > 0).sort((a, b) => (a.d < b.d ? -1 : a.d > b.d ? 1 : 0));
  if (!pts.length) return null;
  const first = pts[0]!.d;
  const windows: Record<string, PreWindow> = {};
  const series: Draft["series"] = {};
  for (const days of FX_TREND_WINDOWS) {
    if (first > addDays(windowStart(asOf, days), FX_SPAN_SLACK_DAYS)) continue;
    const slice = windowSlice(pts, days, asOf);
    series[String(days)] = { points: slice, basis: "median" };
    windows[String(days)] = guardWindow(evaluateWindow(slice, days, "fx"));
  }
  const present = Object.values(windows).map((w) => w.days);
  if (!present.length) return null;
  const primaryWindow = windows[String(FX_PRIMARY_WINDOW)] ? FX_PRIMARY_WINDOW : Math.max(...present);
  return {
    key: `fx|${code}`,
    vertical: "fx",
    kind: "fx",
    label: FX_LABELS[code] ?? code,
    labels: null,
    dims: null,
    currency: code,
    link: { kind: "cotizacion", code },
    windows,
    series,
    fallback: pts[pts.length - 1]!,
    regime: guardRegime(detectRegime(windowSlice(pts, TREND_REGIME_LOOKBACK_DAYS, asOf), "fx")),
    fx: yearPosition(pts, asOf),
    primaryWindow,
  };
}

// ---------------------------------------------------------------- assembly

export interface BuildTrendsResult {
  docs: MarketTrendDoc[];
  summary: MarketTrendSummary;
  /**
   * Keys whose previous document is NEWER than `asOf` (a run for an older day): returned unchanged
   * in `docs` so the summary still counts them, and never to be written — rewriting would drop the
   * newer days of its history and step its hysteresis backwards.
   */
  kept: string[];
}

export function buildTrends(input: BuildTrendsInput): BuildTrendsResult {
  const { asOf } = input;
  const all = new Map(input.marketDocs.map((d) => [d.key, d]));
  const memo = new Map<string, DayValue[]>();
  const pointsOf = (d: MarketSeriesDoc): DayValue[] => {
    let p = memo.get(d.key);
    if (!p) memo.set(d.key, (p = marketPoints(d)));
    return p;
  };

  const drafts: Draft[] = [];
  for (const doc of input.marketDocs) {
    const draft = marketDraft(doc, all, pointsOf, asOf);
    if (draft) drafts.push(draft);
  }
  const codes = Object.keys(input.fx).sort((a, b) => fxRank(a) - fxRank(b) || (a < b ? -1 : 1));
  for (const code of codes) {
    const draft = fxDraft(code, input.fx[code]!, asOf);
    if (draft) drafts.push(draft);
  }

  // Benjamini-Hochberg per family (vertical, window days).
  const families = new Map<string, Array<{ draft: Draft; w: string }>>();
  for (const draft of drafts)
    for (const w of Object.keys(draft.windows)) {
      const fam = `${draft.vertical}|${w}`;
      const list = families.get(fam) ?? [];
      list.push({ draft, w });
      families.set(fam, list);
    }
  const finalWindows = new Map<Draft, Record<string, WindowResult>>(drafts.map((d) => [d, {}]));
  for (const list of families.values()) {
    const out = applyFdr(list.map(({ draft, w }) => draft.windows[w]!));
    list.forEach(({ draft, w }, i) => {
      const r = out[i]!;
      finalWindows.get(draft)![w] = r.q !== null && !Number.isFinite(r.q) ? { ...r, q: null, verdict: "sin-tendencia" } : r;
    });
  }

  const kept: string[] = [];
  const docs: MarketTrendDoc[] = drafts.map((draft) => {
    const newer = input.previous.get(draft.key);
    if (newer && newer.updatedAt > asOf) {
      kept.push(draft.key);
      return newer;
    }
    const windows = finalWindows.get(draft)!;
    const primary = String(draft.primaryWindow);
    const today = windows[primary]!.verdict;
    const s = draft.series[primary]!;
    const last = s.points[s.points.length - 1] ?? draft.fallback;
    const prev = input.previous.get(draft.key);
    // A re-run for a day already counted never advances the hysteresis twice (older days are kept above).
    const rerun = prev?.published && prev.updatedAt >= asOf;
    const published = rerun ? prev!.published! : advancePublished(prev?.published ?? null, today, asOf);
    const history = [...(prev?.history ?? []).filter((h) => h.d < asOf), { d: asOf, verdict: today }].slice(-TREND_HISTORY_MAX);
    const doc: MarketTrendDoc = {
      key: draft.key,
      vertical: draft.vertical,
      label: draft.label,
      labels: draft.labels,
      dims: draft.dims,
      currency: draft.currency,
      link: draft.link,
      basis: s.basis,
      updatedAt: asOf,
      dataAsOf: last.d,
      latest: { v: last.v, n: last.n },
      windows,
      primaryWindow: draft.primaryWindow,
      regime: draft.regime,
      published,
      history,
    };
    if (draft.fx) doc.fx = draft.fx;
    return doc;
  });

  return { docs, summary: buildSummary(docs, input), kept };
}

function fxRank(code: string): number {
  const i = FX_ORDER.indexOf(code);
  return i < 0 ? FX_ORDER.length : i;
}

function moverRow(doc: MarketTrendDoc): MoverRow {
  const w = doc.windows[String(doc.primaryWindow)]!;
  return {
    key: doc.key,
    label: doc.label,
    vertical: doc.vertical,
    verdict: doc.published?.verdict ?? "sin-tendencia",
    ratePerMonth: w.ratePerMonth,
    windowDays: w.days,
    n: doc.latest.n,
    link: doc.link,
  };
}

const MOVER_VERTICALS: readonly TrendVertical[] = ["alquiler", "venta", "autos"];

function buildSummary(docs: readonly MarketTrendDoc[], input: BuildTrendsInput): MarketTrendSummary {
  const markets = emptyCountsByVertical();
  const up: MarketTrendDoc[] = [];
  const down: MarketTrendDoc[] = [];
  let dataAsOf = "";
  for (const doc of docs) {
    if (doc.dataAsOf > dataAsOf) dataAsOf = doc.dataAsOf;
    const w = doc.windows[String(doc.primaryWindow)];
    if (!w?.eligible) continue;
    const verdict = doc.published?.verdict ?? "sin-tendencia";
    const c = markets[doc.vertical];
    c.eligible += 1;
    if (verdict === "sube") c.sube += 1;
    else if (verdict === "baja") c.baja += 1;
    else c.sinTendencia += 1;
    if (doc.vertical === "fx") continue;
    // A mover needs today's verdict to agree with the published one: while the hysteresis holds an
    // old "sube" the window's rate may already point down, and the row would show a falling rate
    // under "lo que más sube".
    if (w.verdict !== verdict) continue;
    if (verdict === "sube") up.push(doc);
    else if (verdict === "baja") down.push(doc);
  }
  const byN = (a: MarketTrendDoc, b: MarketTrendDoc): number => b.latest.n - a.latest.n || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  // Capped PER MARKET, not overall: with one cap across markets the hundreds of rental cohorts
  // could fill all ten rows and leave the venta and autos cards empty while they had movers.
  const perMarket = (list: MarketTrendDoc[]): MoverRow[] =>
    MOVER_VERTICALS.flatMap((v) =>
      list
        .filter((d) => d.vertical === v)
        .sort(byN)
        .slice(0, TREND_MOVERS_MAX)
        .map(moverRow),
    );
  return {
    key: "summary",
    generatedAt: input.generatedAt ?? input.asOf,
    dataAsOf: dataAsOf || input.asOf,
    markets,
    movers: {
      up: perMarket(up),
      down: perMarket(down),
    },
    fx: docs.filter((d) => d.vertical === "fx").map(moverRow),
    latestReport: input.latestReport ?? null,
  };
}
