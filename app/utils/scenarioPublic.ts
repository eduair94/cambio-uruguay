// Lo que /api/scenarios/<moneda> publica de los escenarios, armado campo por campo
// (docs/superpowers/specs/2026-12-17-escenarios-dolar-design.md). Lo que no está acá no sale: ni
// el prompt, ni los eventos descartados (sólo cuántos), ni los ids de Mongo.
import type { FanDay } from './scenarioFan'

export interface PublicScenarioEvent {
  id: string
  date: string
  day: number
  title: string
  probability: number
  impactPct: number
  requestedImpactPct: number | null
  rationale: string
  sources: { title: string; link: string }[]
}

export interface PublicCalibrationRow {
  lag: number
  n: number
  coverage80: number | null
  coverage50: number | null
}

export interface PublicScenarioCorrection {
  forecastDate: string
  lag: number
  date: string
  actual: number
  expected: number
  p10: number
  p90: number
  band: string
  deviationPct: number
  summary: string
  drivers: { key: string; changePct: number }[]
  moves: { date: string; pctChange: number; narrative: string | null }[]
  events: { id: string; title: string; date: string; probability: number; outcome: string | null }[]
}

export interface PublicScenario {
  currency: string
  date: string
  asOf: string
  anchor: number
  horizonDates: string[]
  returns: number[]
  base: FanDay[]
  mixed: FanDay[]
  events: PublicScenarioEvent[]
  rejectedEvents: number
  impactCapPct: number
  params: { paths: number; block: number; seed: number } | null
  calibration: { backtest: PublicCalibrationRow[]; live: PublicCalibrationRow[] }
  corrections: PublicScenarioCorrection[]
}

/** Una proyección más vieja que esto ya no ancla en el precio de hoy: no se sirve. */
export const SCENARIO_MAX_AGE_DAYS = 10
/** Correcciones que se muestran, las más nuevas primero. */
export const SCENARIO_CORRECTIONS_SHOWN = 6

const num = (x: unknown): number => (typeof x === 'number' && Number.isFinite(x) ? x : 0)
const str = (x: unknown): string => (typeof x === 'string' ? x : '')
const numOrNull = (x: unknown): number | null =>
  typeof x === 'number' && Number.isFinite(x) ? x : null

function fanDays(rows: unknown): FanDay[] {
  if (!Array.isArray(rows)) return []
  return rows.map((r: any) => ({
    day: num(r?.day),
    p10: num(r?.p10),
    p25: num(r?.p25),
    p50: num(r?.p50),
    p75: num(r?.p75),
    p90: num(r?.p90),
  }))
}

function calibrationRows(rows: unknown): PublicCalibrationRow[] {
  if (!Array.isArray(rows)) return []
  return rows.map((r: any) => ({
    lag: num(r?.lag),
    n: num(r?.n),
    coverage80: numOrNull(r?.coverage80),
    coverage50: numOrNull(r?.coverage50),
  }))
}

function daysBetween(fromIso: string, toIso: string): number {
  return Math.round(
    (Date.parse(`${toIso}T12:00:00Z`) - Date.parse(`${fromIso}T12:00:00Z`)) / 86400000
  )
}

export function toPublicScenario(
  forecast: any,
  evaluations: any[],
  meta: any,
  today: string
): PublicScenario | null {
  if (!forecast || !str(forecast.date) || !(num(forecast.anchor) > 0)) return null
  if (daysBetween(str(forecast.date), today) > SCENARIO_MAX_AGE_DAYS) return null
  const params = forecast.params
  return {
    currency: str(forecast.currency),
    date: str(forecast.date),
    asOf: str(forecast.asOf),
    anchor: num(forecast.anchor),
    horizonDates: Array.isArray(forecast.horizonDates) ? forecast.horizonDates.map(str) : [],
    returns: Array.isArray(forecast.returns) ? forecast.returns.map(num) : [],
    base: fanDays(forecast.base),
    mixed: fanDays(forecast.mixed),
    events: (Array.isArray(forecast.events) ? forecast.events : []).map((e: any) => ({
      id: str(e?.id),
      date: str(e?.date),
      day: num(e?.day),
      title: str(e?.title),
      probability: num(e?.probability),
      impactPct: num(e?.impactPct),
      requestedImpactPct: numOrNull(e?.requestedImpactPct),
      rationale: str(e?.rationale),
      sources: (Array.isArray(e?.sources) ? e.sources : []).map((s: any) => ({
        title: str(s?.title),
        link: str(s?.link),
      })),
    })),
    rejectedEvents: Array.isArray(forecast.rejectedEvents) ? forecast.rejectedEvents.length : 0,
    impactCapPct: num(forecast.impactCapPct),
    params: params
      ? { paths: num(params.paths), block: num(params.block), seed: num(params.seed) }
      : null,
    calibration: { backtest: calibrationRows(meta?.backtest), live: calibrationRows(meta?.live) },
    corrections: evaluations
      .filter(e => e?.correction)
      .slice(0, SCENARIO_CORRECTIONS_SHOWN)
      .map(e => ({
        forecastDate: str(e.forecastDate),
        lag: num(e.lag),
        date: str(e.date),
        actual: num(e.actual),
        expected: num(e.expected),
        p10: num(e.p10),
        p90: num(e.p90),
        band: str(e.band),
        deviationPct: num(e.correction.deviationPct),
        summary: str(e.correction.summary),
        drivers: (Array.isArray(e.correction.drivers) ? e.correction.drivers : []).map(
          (d: any) => ({
            key: str(d?.key),
            changePct: num(d?.changePct),
          })
        ),
        moves: (Array.isArray(e.correction.moves) ? e.correction.moves : []).map((m: any) => ({
          date: str(m?.date),
          pctChange: num(m?.pctChange),
          narrative: typeof m?.narrative === 'string' ? m.narrative : null,
        })),
        events: (Array.isArray(e.correction.events) ? e.correction.events : []).map((x: any) => ({
          id: str(x?.id),
          title: str(x?.title),
          date: str(x?.date),
          probability: num(x?.probability),
          outcome: typeof x?.outcome === 'string' ? x.outcome : null,
        })),
      })),
  }
}
