// COPIA de app/utils/scenarioFan.ts para el backend (job currency-scenarios). No editar sólo acá:
// tests/scenarios/fan_parity.test.ts corre las dos sobre las mismas entradas y falla si difieren.
//
// Puro y determinista: misma entrada, mismo abanico. Lo calcula el job `currency-scenarios` para
// guardarlo (y puntuarlo después) y lo recalcula el navegador cuando el lector saca o pone un
// evento. El backend lleva una copia en `classes/scenarios/fan.ts`, vigilada por un test de paridad.
//
// La curva NO la dibuja la IA: la base es un bootstrap por bloques de los rendimientos diarios
// medidos, sin tendencia (un paseo al azar centrado: la tendencia de los dos años pasados no es una
// predicción). Los eventos suman un salto en su fecha con su probabilidad.

/** Un evento fechado que puede mover el precio. `day` es el día hábil (1 = el próximo). */
export interface FanEvent {
  /** Identidad estable: fija el sorteo del evento, así sacar otro no cambia el suyo. */
  id: string;
  day: number;
  /** Probabilidad de que ocurra el resultado que mueve el precio, 0–1. */
  probability: number;
  /** Cuánto movería el precio si ocurre, en % (con signo). */
  impactPct: number;
}

export interface FanInput {
  /** Rendimientos logarítmicos diarios observados (ln(p_t / p_{t-1})). */
  returns: readonly number[];
  /** Días hábiles hacia adelante. */
  horizon: number;
  events?: readonly FanEvent[];
  paths?: number;
  /** Largo de los bloques del bootstrap: conserva las rachas de varios días. */
  block?: number;
  seed?: number;
}

/** Percentiles del precio relativo al de hoy (1 = sin cambio) para un día hábil. */
export interface FanDay {
  day: number;
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export const FAN_DEFAULTS = { paths: 2000, block: 10, seed: 20261217 } as const;

/** Generador con semilla (mulberry32): el mismo abanico en el job y en el navegador. */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** FNV-1a de 32 bits: la semilla de cada evento sale de su id. */
function hash(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** El valor en la fracción `q` de una lista ORDENADA, interpolando entre vecinos. */
export function quantileSorted(sorted: readonly number[], q: number): number {
  if (!sorted.length) return Number.NaN;
  const pos = (sorted.length - 1) * q;
  const lo = Math.floor(pos);
  const hi = Math.ceil(pos);
  return sorted[lo]! + (sorted[hi]! - sorted[lo]!) * (pos - lo);
}

/**
 * Los rendimientos logarítmicos de una serie de precios, sin tendencia (centrados en cero).
 * Ignora precios no positivos y saltos de más de 15 % en un día (un error de carga, no un mercado).
 */
export function demeanedLogReturns(prices: readonly number[]): number[] {
  const out: number[] = [];
  for (let i = 1; i < prices.length; i++) {
    const prev = prices[i - 1]!;
    const cur = prices[i]!;
    if (!(prev > 0) || !(cur > 0)) continue;
    const r = Math.log(cur / prev);
    if (Math.abs(r) > 0.15) continue;
    out.push(r);
  }
  if (!out.length) return out;
  const mean = out.reduce((a, b) => a + b, 0) / out.length;
  return out.map((r) => r - mean);
}

/** El abanico: percentiles por día hábil del precio relativo, con los eventos mezclados. */
export function scenarioFan(input: FanInput): FanDay[] {
  const { returns, horizon } = input;
  const paths = input.paths ?? FAN_DEFAULTS.paths;
  const block = Math.max(1, input.block ?? FAN_DEFAULTS.block);
  const random = seededRandom(input.seed ?? FAN_DEFAULTS.seed);
  const events = (input.events ?? []).filter(
    (e) => e.day >= 1 && e.day <= horizon && e.probability > 0 && Number.isFinite(e.impactPct),
  );
  if (!returns.length || horizon < 1) return [];

  // Cada evento sortea con su propio generador: sacarlo o ponerlo no mueve la base ni a los otros.
  const eventRandom = events.map((e) => seededRandom((input.seed ?? FAN_DEFAULTS.seed) ^ hash(e.id)));

  // valuesByDay[d][path] = precio relativo al final del día hábil d+1
  const valuesByDay: number[][] = Array.from({ length: horizon }, () =>
    Array.from<number>({ length: paths }),
  );
  for (let path = 0; path < paths; path++) {
    let logLevel = 0;
    let cursor = 0;
    let left = 0;
    const jumps = new Map<number, number>();
    for (const [i, event] of events.entries()) {
      const draw = eventRandom[i]!;
      const occurs = draw() < event.probability;
      const size = 0.5 + draw(); // 0,5×–1,5× el impacto declarado
      if (occurs) {
        const jump = Math.log(1 + (event.impactPct / 100) * size);
        jumps.set(event.day, (jumps.get(event.day) ?? 0) + jump);
      }
    }
    for (let d = 0; d < horizon; d++) {
      if (left === 0) {
        cursor = Math.floor(random() * returns.length);
        left = block;
      }
      logLevel += returns[cursor % returns.length]!;
      cursor++;
      left--;
      logLevel += jumps.get(d + 1) ?? 0;
      valuesByDay[d]![path] = Math.exp(logLevel);
    }
  }

  return valuesByDay.map((values, d) => {
    const sorted = values.sort((a, b) => a - b);
    return {
      day: d + 1,
      p10: quantileSorted(sorted, 0.1),
      p25: quantileSorted(sorted, 0.25),
      p50: quantileSorted(sorted, 0.5),
      p75: quantileSorted(sorted, 0.75),
      p90: quantileSorted(sorted, 0.9),
    };
  });
}

/** Dónde cayó un precio real dentro del abanico de su día. */
export type FanBand = "below-p10" | "p10-p25" | "p25-p75" | "p75-p90" | "above-p90";

export function bandOf(ratio: number, day: FanDay): FanBand {
  if (ratio < day.p10) return "below-p10";
  if (ratio < day.p25) return "p10-p25";
  if (ratio <= day.p75) return "p25-p75";
  if (ratio <= day.p90) return "p75-p90";
  return "above-p90";
}

/** Los próximos `n` días hábiles (lunes a viernes) después de `fromIso` (YYYY-MM-DD). */
export function nextBusinessDays(fromIso: string, n: number): string[] {
  const out: string[] = [];
  const date = new Date(`${fromIso.slice(0, 10)}T12:00:00Z`);
  while (out.length < n) {
    date.setUTCDate(date.getUTCDate() + 1);
    const weekday = date.getUTCDay();
    if (weekday !== 0 && weekday !== 6) out.push(date.toISOString().slice(0, 10));
  }
  return out;
}

/** El día hábil (1 = el próximo) de una fecha, contado desde `fromIso`; `null` si cae fuera. */
export function businessDayIndex(fromIso: string, dateIso: string, horizon: number): number | null {
  const days = nextBusinessDays(fromIso, horizon);
  const target = dateIso.slice(0, 10);
  const exact = days.indexOf(target);
  if (exact >= 0) return exact + 1;
  // Un evento en fin de semana pega el próximo día hábil.
  const next = days.findIndex((d) => d > target);
  return next >= 0 && target > fromIso.slice(0, 10) ? next + 1 : null;
}
