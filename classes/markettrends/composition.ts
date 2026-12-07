// Mediana ajustada por composición (spec §4): el valor de una cohorte agregada (departamento,
// Uruguay, "todos los autos", el barrio entero) es el promedio ponderado de las medianas de sus
// subcohortes finas, con pesos FIJOS — la cantidad de avisos de cada subcohorte el primer día de la
// ventana con más subcohortes presentes. Así un mes en que entran muchos monoambientes no "baja" el
// alquiler de Montevideo.
import { TREND_MIX_MIN_WEIGHT, type DayValue } from "./types";

const usable = (p: DayValue): boolean => Number.isFinite(p.v) && Number.isFinite(p.n) && p.n > 0;

type Child = { key: string; points: readonly DayValue[] };

/** Each child's usable points inside [fromDay, toDay], by day. */
function childDays(children: ReadonlyArray<Child>, fromDay: string, toDay: string): Array<Map<string, DayValue>> {
  return children.map((c) => {
    const m = new Map<string, DayValue>();
    for (const p of c.points) if (p.d >= fromDay && p.d <= toDay && usable(p)) m.set(p.d, p);
    return m;
  });
}

function baseDayOf(byChild: ReadonlyArray<Map<string, DayValue>>): string | null {
  const days = [...new Set(byChild.flatMap((m) => [...m.keys()]))].sort();
  if (days.length === 0) return null;
  // Base day = the first day with the MOST children present, not simply the first day with data:
  // on a thin first day (a partial scrape, a big child below the sample minimum for one day) every
  // missing child would weigh 0 for the whole window, the 70 % rule would be measured against that
  // same degenerate total, and the aggregate would silently become one small sub-cohort under the
  // aggregate's label. A count of children (not of listings) keeps the base on the first day when
  // a child's n grows inside the window, which is exactly what the fixed weights are for. A tie in
  // the count goes to the earliest day.
  const presentOn = (d: string): number => byChild.reduce((c, m) => c + (m.has(d) ? 1 : 0), 0);
  const mostPresent = Math.max(...days.map(presentOn));
  return days.find((d) => presentOn(d) === mostPresent)!;
}

/** The base day `mixAdjusted` would use for these children over [fromDay, toDay], or null without data. */
export function mixBaseDay(children: ReadonlyArray<Child>, fromDay: string, toDay: string): string | null {
  return baseDayOf(childDays(children, fromDay, toDay));
}

/**
 * Mix-adjusted series over [fromDay, toDay] (inclusive, "YYYY-MM-DD").
 * - Base day = the first day in the window on which the largest number of children has a usable
 *   value. Each child's weight = its `n` that day; a child absent on the base day weighs 0 for the
 *   whole window. Days before the base day are evaluated with the same weights.
 * - Day value = Σ w·v / Σ w over the weighted children present that day; the day is skipped when
 *   they weigh less than TREND_MIX_MIN_WEIGHT of the base total.
 * - Output `n` = Σ n that day of the weighted children present (the sample behind the value: a
 *   child with weight 0 contributes nothing to the value, so it does not count toward the gate).
 */
export function mixAdjusted(children: ReadonlyArray<Child>, fromDay: string, toDay: string): DayValue[] {
  const byChild = childDays(children, fromDay, toDay);
  const baseDay = baseDayOf(byChild);
  if (baseDay === null) return [];
  const days = [...new Set(byChild.flatMap((m) => [...m.keys()]))].sort();
  const weights = byChild.map((m) => m.get(baseDay)?.n ?? 0);
  const baseTotal = weights.reduce((a, b) => a + b, 0);
  if (!(baseTotal > 0)) return [];

  const out: DayValue[] = [];
  for (const d of days) {
    let w = 0;
    let wv = 0;
    let n = 0;
    byChild.forEach((m, i) => {
      const p = m.get(d);
      if (!p || !(weights[i]! > 0)) return;
      w += weights[i]!;
      wv += weights[i]! * p.v;
      n += p.n;
    });
    if (w > 0 && w / baseTotal >= TREND_MIX_MIN_WEIGHT) out.push({ d, v: wv / w, n });
  }
  return out;
}
