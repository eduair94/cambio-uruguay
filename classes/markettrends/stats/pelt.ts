// PELT (Killick, Fearnhead y Eckley 2012) con costo gaussiano de media y varianza, el `CostNormal`
// de ruptures: costo del tramo = m·ln(σ²) con σ² la varianza poblacional del tramo (el resto de la
// log-verosimilitud, m·(1 + ln 2π), suma lo mismo para cualquier partición). Penalización BIC por
// tramo nuevo: k·ln(n) con k = 2 parámetros (media y varianza).
// ruptures suma 1e-6 fijo a la varianza para no tomar ln(0); acá el piso es RELATIVO a la varianza
// de toda la serie, porque los rendimientos diarios en log tienen varianzas del orden de 1e-5 y un
// piso absoluto de 1e-6 las deformaría.

const RELATIVE_VARIANCE_FLOOR = 1e-6;

/**
 * Change points of `y`: the index where each new segment starts (ascending), empty if none.
 * Every segment has at least `minSize` points. `penalty` defaults to 2·ln(n).
 */
export function pelt(input: readonly number[], opts: { minSize: number; penalty?: number }): number[] {
  const y = input.filter((v) => Number.isFinite(v));
  const n = y.length;
  const minSize = Math.max(1, Math.floor(opts.minSize));
  if (n < 2 * minSize) return [];

  const mean = y.reduce((a, b) => a + b, 0) / n;
  const c = y.map((v) => v - mean);
  const sum = new Float64Array(n + 1);
  const sq = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    sum[i + 1] = sum[i]! + c[i]!;
    sq[i + 1] = sq[i]! + c[i]! * c[i]!;
  }
  const totalVar = sq[n]! / n;
  if (!(totalVar > 0)) return [];
  const floor = totalVar * RELATIVE_VARIANCE_FLOOR;
  const cost = (s: number, e: number): number => {
    const m = e - s;
    const sm = sum[e]! - sum[s]!;
    const v = (sq[e]! - sq[s]! - (sm * sm) / m) / m;
    return m * Math.log(Math.max(v, floor));
  };

  const beta = opts.penalty ?? 2 * Math.log(n);
  const F = new Float64Array(n + 1).fill(Number.POSITIVE_INFINITY);
  const last = new Int32Array(n + 1);
  F[0] = -beta;
  let candidates: number[] = [0];
  for (let t = minSize; t <= n; t += 1) {
    // t - minSize becomes admissible as the start of the last segment ending at t.
    const fresh = t - minSize;
    if (fresh >= minSize && Number.isFinite(F[fresh]!)) candidates.push(fresh);
    let best = Number.POSITIVE_INFINITY;
    let arg = 0;
    const values = new Map<number, number>();
    for (const s of candidates) {
      const v = F[s]! + cost(s, t);
      values.set(s, v);
      if (v + beta < best) {
        best = v + beta;
        arg = s;
      }
    }
    F[t] = best;
    last[t] = arg;
    candidates = candidates.filter((s) => values.get(s)! <= best);
  }

  const changes: number[] = [];
  for (let t = n; t > 0; t = last[t]!) {
    if (last[t]! > 0) changes.push(last[t]!);
  }
  return changes.reverse();
}
