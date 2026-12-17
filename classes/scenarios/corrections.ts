// Cómo le fue a cada proyección y, cuando el precio se le escapó, la corrección explicada con datos
// (docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md, «Correcciones explicadas»).
//
// Se evalúa cada proyección a plazos fijos (LAGS días hábiles después de hecha), no todas contra
// todos los días: una por semana, por mes y por trimestre alcanza para ver si la banda acierta y
// deja a lo sumo tres correcciones por día. Puro: el orquestador trae las series.
import { bandOf, type FanBand, type FanDay } from "./fan";

export const LAGS = [5, 21, 63] as const;

export interface SeriesPoint {
  date: string;
  value: number;
}

export interface ForecastForEvaluation {
  date: string;
  anchor: number;
  horizonDates: string[];
  mixed: FanDay[];
  events: { id: string; title: string; date: string; probability: number; impactPct: number }[];
}

export interface Evaluation {
  forecastDate: string;
  lag: number;
  /** El día hábil evaluado (horizonDates[lag - 1]). */
  date: string;
  actual: number;
  ratio: number;
  band: FanBand;
  expected: number;
  p10: number;
  p90: number;
}

/**
 * La evaluación de `forecast` al plazo `lag`, si ese día ya pasó y hay precio. Usa el último precio
 * publicado hasta ese día (un feriado no deja la evaluación sin hacer).
 */
export function evaluate(
  forecast: ForecastForEvaluation,
  lag: number,
  series: SeriesPoint[],
): Evaluation | null {
  const date = forecast.horizonDates[lag - 1];
  const day = forecast.mixed[lag - 1];
  if (!date || !day || !(forecast.anchor > 0)) return null;
  const known = series.filter((p) => p.date <= date);
  const last = known[known.length - 1];
  // Sin un precio de ese día o de los dos anteriores, todavía no se puede decir nada.
  if (!last || last.date < shiftIso(date, -4)) return null;
  const ratio = last.value / forecast.anchor;
  return {
    forecastDate: forecast.date,
    lag,
    date,
    actual: last.value,
    ratio,
    band: bandOf(ratio, day),
    expected: round(forecast.anchor * day.p50),
    p10: round(forecast.anchor * day.p10),
    p90: round(forecast.anchor * day.p90),
  };
}

/** Fuera del 80 % siempre; fuera del 50 % sólo si la evaluación anterior del mismo plazo también. */
export function needsCorrection(band: FanBand, previousBand: FanBand | null): boolean {
  if (band === "below-p10" || band === "above-p90") return true;
  const outside50 = (b: FanBand | null) => b !== null && b !== "p25-p75";
  return outside50(band) && outside50(previousBand);
}

/** Cuánto se movió cada driver entre dos fechas (último dato hasta cada una), de mayor a menor. */
export function driverChanges(
  series: { key: string; points: SeriesPoint[] }[],
  from: string,
  to: string,
): { key: string; changePct: number }[] {
  const at = (points: SeriesPoint[], date: string) => {
    let found: SeriesPoint | undefined;
    for (const p of points) if (p.date <= date) found = p;
    return found;
  };
  const out: { key: string; changePct: number }[] = [];
  for (const { key, points } of series) {
    const a = at(points, from);
    const b = at(points, to);
    if (!a || !b || a.date === b.date || !(a.value > 0)) continue;
    out.push({ key, changePct: Number((((b.value - a.value) / a.value) * 100).toFixed(2)) });
  }
  return out.sort((x, y) => Math.abs(y.changePct) - Math.abs(x.changePct));
}

export type EventOutcome = "happened" | "did-not" | "postponed" | "unknown";

export interface Correction {
  deviationPct: number;
  drivers: { key: string; changePct: number }[];
  moves: { date: string; pctChange: number; narrative: string | null }[];
  events: { id: string; title: string; date: string; probability: number; outcome: EventOutcome | null }[];
  summary: string;
}

const BAND_WORDS: Record<FanBand, string> = {
  "below-p10": "por debajo de la banda del 80 %",
  "p10-p25": "en la parte baja de la banda",
  "p25-p75": "dentro del rango más probable",
  "p75-p90": "en la parte alta de la banda",
  "above-p90": "por encima de la banda del 80 %",
};

const OUTCOME_WORDS: Record<EventOutcome, string> = {
  happened: "ocurrió",
  "did-not": "no ocurrió",
  postponed: "se postergó",
  unknown: "sin confirmar",
};

const pct = (x: number) => `${x >= 0 ? "+" : "−"}${Math.abs(x).toFixed(2).replace(".", ",")} %`;
const money = (x: number) => `$ ${x.toFixed(2).replace(".", ",")}`;
const day = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

/**
 * La corrección de una evaluación fuera de banda. El texto es una plantilla con las cifras: nada de
 * lo que dice sale de un modelo (las explicaciones de los saltos ya están archivadas con fuente).
 */
export function buildCorrection(
  evaluation: Evaluation,
  forecast: ForecastForEvaluation,
  input: {
    drivers: { key: string; changePct: number }[];
    driverLabels: Record<string, string>;
    moves: { date: string; pctChange: number; narrative: string | null }[];
    outcomes: Record<string, EventOutcome>;
  },
): Correction {
  const deviationPct = Number(
    (((evaluation.actual - evaluation.expected) / evaluation.expected) * 100).toFixed(2),
  );
  const events = forecast.events
    .filter((e) => e.date <= evaluation.date)
    .map((e) => ({
      id: e.id,
      title: e.title,
      date: e.date,
      probability: e.probability,
      outcome: input.outcomes[e.id] ?? null,
    }));
  const drivers = input.drivers.slice(0, 4);

  const parts = [
    `El ${day(forecast.date)} la proyección a ${evaluation.lag} días hábiles daba ${money(evaluation.expected)} ` +
      `(80 %: ${money(evaluation.p10)} a ${money(evaluation.p90)}). El ${day(evaluation.date)} cotizó ` +
      `${money(evaluation.actual)}, ${pct(deviationPct)} contra lo esperado, ${BAND_WORDS[evaluation.band]}.`,
  ];
  if (drivers.length) {
    parts.push(
      `En ese lapso: ${drivers
        .map((d) => `${input.driverLabels[d.key] ?? d.key} ${pct(d.changePct)}`)
        .join(", ")}.`,
    );
  }
  if (input.moves.length) {
    parts.push(
      `Saltos fuertes en el medio: ${input.moves.map((m) => `${day(m.date)} (${pct(m.pctChange)})`).join(", ")}.`,
    );
  }
  if (events.length) {
    parts.push(
      `Eventos previstos: ${events
        .map((e) => `${e.title}, ${OUTCOME_WORDS[e.outcome ?? "unknown"]}`)
        .join("; ")}.`,
    );
  }
  return { deviationPct, drivers, moves: input.moves, events, summary: parts.join(" ") };
}

/** Cobertura de las bandas por plazo, sobre las evaluaciones ya hechas. */
export function calibration(
  evaluations: { lag: number; band: FanBand }[],
): { lag: number; n: number; coverage80: number | null; coverage50: number | null }[] {
  return LAGS.map((lag) => {
    const rows = evaluations.filter((e) => e.lag === lag);
    const n = rows.length;
    if (!n) return { lag, n, coverage80: null, coverage50: null };
    const in80 = rows.filter((e) => e.band !== "below-p10" && e.band !== "above-p90").length;
    const in50 = rows.filter((e) => e.band === "p25-p75").length;
    return { lag, n, coverage80: Number((in80 / n).toFixed(3)), coverage50: Number((in50 / n).toFixed(3)) };
  });
}

function shiftIso(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

const round = (x: number) => Number(x.toFixed(4));
