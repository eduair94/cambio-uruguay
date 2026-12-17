// El orquestador del job `currency-scenarios` (sync_scenarios.ts): proyección del día, eventos
// verificados, evaluaciones de las proyecciones vencidas con su corrección explicada, resultado de
// los eventos ya pasados y calibración. Ver docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md.
//
// Lo puro vive en fan.ts / events.ts / corrections.ts / backtest.ts; acá sólo se leen y escriben
// datos. Cada etapa con IA es opcional: si la búsqueda no contesta, la proyección sale sin eventos
// (el abanico base sigue siendo válido) y las correcciones salen sin el resultado de los eventos.
import { askGrounded } from "../llm";
import {
  detectMoves,
  driversFor,
  fetchCanonicalSeries,
  loadDriverSeries,
  type SeriesPoint,
} from "../explain/moves";
import { montevideoToday } from "../monitor/events";
import { MoveExplanationModel } from "../models/MoveExplanation";
import { ScenarioEvaluationModel, type ScenarioEvaluationDoc } from "../models/ScenarioEvaluation";
import { ScenarioForecastModel, type ScenarioForecastDoc } from "../models/ScenarioForecast";
import { ScenarioMetaModel, type ScenarioMetaDoc } from "../models/ScenarioMeta";
import { backtestCoverage } from "./backtest";
import {
  buildCorrection,
  calibration,
  driverChanges,
  evaluate,
  LAGS,
  needsCorrection,
  type EventOutcome,
} from "./corrections";
import {
  acceptEvents,
  buildEventsPrompt,
  impactCapFromMoves,
  parseEventsReply,
  type ScenarioEvent,
} from "./events";
import { demeanedLogReturns, FAN_DEFAULTS, nextBusinessDays, scenarioFan } from "./fan";

export const HORIZON = Math.max(...LAGS);
/** Dos años de días hábiles: lo que alimenta el bootstrap. */
export const WINDOW_DAYS = 500;
/**
 * Meses de serie que se leen. La ventana del bootstrap son los últimos dos años, pero los saltos de
 * más de 1 % son pocos (24 en cuatro años): el tope de impacto y el backtest necesitan toda la serie.
 */
const SERIES_MONTHS = 60;
/** Eventos vencidos que se preguntan por corrida (una sola búsqueda). */
const OUTCOMES_PER_RUN = 8;

export interface RunOptions {
  dryRun?: boolean;
  now?: Date;
}

export interface RunSummary {
  currency: string;
  date: string;
  asOf: string;
  anchor: number;
  events: number;
  rejectedEvents: number;
  evaluations: number;
  corrections: number;
  outcomesResolved: number;
}

type Outcomes = ScenarioMetaDoc["eventOutcomes"];

export async function runScenarios(currency: string, options: RunOptions = {}): Promise<RunSummary> {
  const now = options.now ?? new Date();
  const today = montevideoToday(now);
  const series = await fetchCanonicalSeries(currency, SERIES_MONTHS);
  if (series.length < WINDOW_DAYS / 2) {
    throw new Error(`[scenarios] ${currency}: sólo ${series.length} precios, no alcanza para el abanico`);
  }
  const last = series[series.length - 1]!;
  const meta = (await ScenarioMetaModel.findOne({ currency }).lean()) as ScenarioMetaDoc | null;
  const outcomes: Outcomes = { ...(meta?.eventOutcomes ?? {}) };

  // 1. Qué pasó con los eventos ya vencidos (antes de corregir, para que la corrección lo diga).
  const outcomesResolved = await resolveOutcomes(currency, today, outcomes);

  // 2. Evaluaciones y correcciones de lo vencido.
  const driverSeries = await loadDriverSeries(currency).catch((e) => {
    console.warn(
      `[scenarios] ${currency}: sin series de drivers, las correcciones no los nombran:`,
      e?.message || e,
    );
    return [];
  });
  const labels = Object.fromEntries(driversFor(currency).map((d) => [d.key, d.label]));
  const { evaluations, corrections } = await evaluateDue(
    currency,
    series,
    driverSeries,
    labels,
    outcomes,
    options,
  );

  // 3. La proyección de hoy.
  const forecast = await buildForecast(currency, today, series);

  // 4. Calibración: la del modelo sobre la historia y la de lo ya puntuado.
  const scored = (await ScenarioEvaluationModel.find({ currency }, { lag: 1, band: 1 }).lean()) as Pick<
    ScenarioEvaluationDoc,
    "lag" | "band"
  >[];
  const backtest = backtestCoverage(series.map((p) => p.value));

  if (!options.dryRun) {
    await ScenarioForecastModel.updateOne({ currency, date: today }, { $set: forecast }, { upsert: true });
    await ScenarioMetaModel.updateOne(
      { currency },
      { $set: { lastRunAt: now, backtest, live: calibration(scored), eventOutcomes: outcomes } },
      { upsert: true },
    );
  } else {
    console.log(
      JSON.stringify({ forecast: { ...forecast, returns: forecast.returns.length }, backtest }, null, 2),
    );
  }

  return {
    currency,
    date: today,
    asOf: last.date,
    anchor: last.value,
    events: forecast.events.length,
    rejectedEvents: forecast.rejectedEvents.length,
    evaluations,
    corrections,
    outcomesResolved,
  };
}

export async function buildForecast(
  currency: string,
  today: string,
  series: SeriesPoint[],
): Promise<ScenarioForecastDoc> {
  const last = series[series.length - 1]!;
  const horizonDates = nextBusinessDays(last.date, HORIZON);
  // Redondeados ANTES de usarlos: el navegador recalcula el abanico con los mismos números que se
  // guardan y, con los mismos eventos, tiene que dar exactamente la curva guardada.
  const returns = demeanedLogReturns(series.slice(-(WINDOW_DAYS + 1)).map((p) => p.value)).map((r) =>
    Number(r.toFixed(7)),
  );
  const base = scenarioFan({ returns, horizon: HORIZON });
  const impactCapPct = impactCapFromMoves(detectMoves(series, 1).map((m) => m.pctChange));

  let events: ScenarioEvent[] = [];
  let rejectedEvents: { title: string; reason: string }[] = [];
  const reply = await askGrounded(
    buildEventsPrompt(currency, today, last.value, horizonDates[horizonDates.length - 1]!),
  ).catch((e) => {
    console.warn(`[scenarios] ${currency}: la búsqueda de eventos falló:`, e?.message || e);
    return null;
  });
  if (reply) {
    ({ events, rejected: rejectedEvents } = acceptEvents(parseEventsReply(reply.text), {
      horizonDates,
      sourceUris: reply.sourceUris,
      impactCapPct,
    }));
  } else {
    console.warn(`[scenarios] ${currency}: la búsqueda de eventos no contestó; proyección sin eventos`);
  }
  const mixed = events.length
    ? scenarioFan({
        returns,
        horizon: HORIZON,
        events: events.map((e) => ({
          id: e.id,
          day: e.day,
          probability: e.probability,
          impactPct: e.impactPct,
        })),
      })
    : base;

  return {
    currency,
    date: today,
    asOf: last.date,
    anchor: last.value,
    horizonDates,
    returns,
    base,
    mixed,
    events,
    rejectedEvents,
    impactCapPct,
    params: { ...FAN_DEFAULTS, windowDays: WINDOW_DAYS },
  };
}

async function evaluateDue(
  currency: string,
  series: SeriesPoint[],
  driverSeries: { key: string; points: SeriesPoint[] }[],
  labels: Record<string, string>,
  outcomes: Outcomes,
  options: RunOptions,
): Promise<{ evaluations: number; corrections: number }> {
  // Una proyección de hace más de ~4 meses ya pasó su último plazo (63 días hábiles).
  const since = series[Math.max(0, series.length - HORIZON - 30)]!.date;
  const forecasts = (await ScenarioForecastModel.find(
    { currency, date: { $gte: since } },
    { date: 1, anchor: 1, horizonDates: 1, mixed: 1, events: 1, asOf: 1 },
  )
    .sort({ date: 1 })
    .lean()) as unknown as ScenarioForecastDoc[];
  if (!forecasts.length) return { evaluations: 0, corrections: 0 };

  const existing = (await ScenarioEvaluationModel.find(
    { currency, forecastDate: { $gte: since } },
    { forecastDate: 1, lag: 1, band: 1 },
  ).lean()) as Pick<ScenarioEvaluationDoc, "forecastDate" | "lag" | "band">[];
  const done = new Map(existing.map((e) => [`${e.forecastDate}|${e.lag}`, e.band]));

  const moveDates = detectMoves(series, 1);
  let evaluations = 0;
  let corrections = 0;
  for (const lag of LAGS) {
    let previousBand: ScenarioEvaluationDoc["band"] | null = null;
    for (const forecast of forecasts) {
      const key = `${forecast.date}|${lag}`;
      const stored = done.get(key);
      if (stored) {
        previousBand = stored;
        continue;
      }
      const evaluation = evaluate(forecast, lag, series);
      if (!evaluation) continue;
      let correction = null;
      if (needsCorrection(evaluation.band, previousBand)) {
        const window = moveDates.filter((m) => m.date > forecast.asOf && m.date <= evaluation.date);
        const explained = await MoveExplanationModel.find(
          { currency, date: { $in: window.map((m) => m.date) } },
          { date: 1, narrative: 1 },
        ).lean();
        const narrativeOf = new Map(explained.map((m) => [m.date, m.narrative ?? null]));
        correction = buildCorrection(evaluation, forecast, {
          drivers: driverChanges(driverSeries, forecast.asOf, evaluation.date),
          driverLabels: labels,
          moves: window.map((m) => ({
            date: m.date,
            pctChange: Number(m.pctChange.toFixed(2)),
            narrative: narrativeOf.get(m.date) ?? null,
          })),
          outcomes: Object.fromEntries(Object.entries(outcomes).map(([id, o]) => [id, o.outcome])),
        });
        corrections++;
      }
      previousBand = evaluation.band;
      evaluations++;
      if (!options.dryRun) {
        await ScenarioEvaluationModel.updateOne(
          { currency, forecastDate: forecast.date, lag },
          { $set: { ...evaluation, currency, correction } },
          { upsert: true },
        );
      }
    }
  }
  return { evaluations, corrections };
}

const OUTCOMES: EventOutcome[] = ["happened", "did-not", "postponed", "unknown"];

/**
 * Pregunta en UNA búsqueda qué pasó con hasta OUTCOMES_PER_RUN eventos vencidos que todavía no
 * tienen resultado. Un resultado firme (ocurrió / no / se postergó) sólo vale con una fuente que la
 * búsqueda abrió; si no, queda «sin confirmar» y se vuelve a preguntar otro día.
 */
async function resolveOutcomes(currency: string, today: string, outcomes: Outcomes): Promise<number> {
  const forecasts = (await ScenarioForecastModel.find({ currency }, { events: 1 })
    .sort({ date: -1 })
    .limit(90)
    .lean()) as Pick<ScenarioForecastDoc, "events">[];
  const pending = new Map<string, ScenarioEvent>();
  for (const f of forecasts) {
    for (const e of f.events ?? []) {
      if (e.date < today && !outcomes[e.id] && !pending.has(e.id)) pending.set(e.id, e);
    }
  }
  const ask = [...pending.values()].slice(0, OUTCOMES_PER_RUN);
  if (!ask.length) return 0;

  const prompt =
    `Para cada evento, buscá en la web si ocurrió el resultado descrito, en la fecha indicada.\n` +
    ask.map((e, i) => `${i + 1}. [${e.id}] ${e.date}: ${e.title} — ${e.rationale}`).join("\n") +
    `\n\nRespondé SOLO un JSON: {"outcomes":[{"id":"...","outcome":"happened|did-not|postponed|unknown",` +
    `"source":"https://..."}]}. "unknown" si no encontrás una fuente que lo confirme.`;
  const reply = await askGrounded(prompt).catch((e) => {
    console.warn(`[scenarios] ${currency}: la búsqueda de resultados de eventos falló:`, e?.message || e);
    return null;
  });
  if (!reply) return 0;
  const parsed = parseEventsReply(reply.text) as { outcomes?: unknown } | null;
  const opened = new Set(reply.sourceUris.map((u) => hostOf(u)).filter(Boolean));
  let resolved = 0;
  for (const row of Array.isArray(parsed?.outcomes) ? parsed!.outcomes : []) {
    const r = row as { id?: unknown; outcome?: unknown; source?: unknown };
    if (typeof r.id !== "string" || !pending.has(r.id)) continue;
    const outcome = OUTCOMES.includes(r.outcome as EventOutcome) ? (r.outcome as EventOutcome) : "unknown";
    const source = typeof r.source === "string" && opened.has(hostOf(r.source)) ? r.source : null;
    // Sin fuente abierta no hay resultado firme: no se guarda y se vuelve a preguntar.
    if (outcome === "unknown" || !source) continue;
    outcomes[r.id] = { outcome, source, checkedAt: today };
    resolved++;
  }
  return resolved;
}

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, "").toLowerCase();
  } catch {
    return "";
  }
}
