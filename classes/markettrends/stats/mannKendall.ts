// Mann-Kendall, con la corrección de Hamed y Rao (1998) para series autocorrelacionadas. Sigue la
// semántica de `original_test` y `hamed_rao_modification_test` de pyMannKendall:
//  - S = Σ sign(y_j - y_i); Var(S) con corrección por empates; z con corrección de continuidad.
//  - Hamed-Rao: se quita la tendencia con la pendiente de Sen (y_i - (i+1)·pendiente), se toman los
//    rangos (promedio en empates), su autocorrelación, y sólo los rezagos con |r_k| fuera de la
//    banda del 95 % (1,96/√n) suman al factor n/n* = 1 + 2/(n(n-1)(n-2)) Σ (n-k)(n-k-1)(n-k-2) r_k.
// Una mediana de precios diaria está autocorrelacionada casi siempre: el test simple declara
// tendencias que no existen.
import { twoSidedP } from "./normal";
import { median, pairwiseSlopes } from "./theilSen";

export interface MannKendallResult {
  s: number;
  varS: number;
  z: number;
  p: number;
  n: number;
}

/** 95 % two-sided normal quantile, the band pyMannKendall uses with its default alpha = 0.05. */
const Z_975 = 1.959963984540054;

function mkScore(y: readonly number[]): number {
  let s = 0;
  for (let i = 0; i < y.length - 1; i += 1) {
    for (let j = i + 1; j < y.length; j += 1) s += Math.sign(y[j]! - y[i]!);
  }
  return s;
}

function tieCorrectedVariance(y: readonly number[]): number {
  const n = y.length;
  const counts = new Map<number, number>();
  for (const v of y) counts.set(v, (counts.get(v) ?? 0) + 1);
  let ties = 0;
  for (const t of counts.values()) ties += t * (t - 1) * (2 * t + 5);
  return (n * (n - 1) * (2 * n + 5) - ties) / 18;
}

/** Average ranks (1-based), like scipy.stats.rankdata(method="average"). */
export function averageRanks(values: readonly number[]): number[] {
  const order = values.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const ranks = new Array<number>(values.length);
  let i = 0;
  while (i < order.length) {
    let j = i;
    while (j + 1 < order.length && order[j + 1]![0] === order[i]![0]) j += 1;
    const rank = (i + j) / 2 + 1;
    for (let k = i; k <= j; k += 1) ranks[order[k]![1]] = rank;
    i = j + 1;
  }
  return ranks;
}

/** Sample autocorrelation r_0..r_maxLag, biased estimator (divide by n), as pyMannKendall's __acf. */
function acf(x: readonly number[], maxLag: number): number[] | null {
  const n = x.length;
  const mean = x.reduce((a, b) => a + b, 0) / n;
  const y = x.map((v) => v - mean);
  let c0 = 0;
  for (const v of y) c0 += v * v;
  if (!(c0 > 0)) return null;
  const out = [1];
  for (let k = 1; k <= maxLag; k += 1) {
    let c = 0;
    for (let t = 0; t + k < n; t += 1) c += y[t]! * y[t + k]!;
    out.push(c / c0);
  }
  return out;
}

/** Hamed-Rao n/n* factor. Returns 1 (no correction) when it cannot be computed or is not positive. */
function hamedRaoFactor(y: readonly number[]): number {
  const n = y.length;
  if (n < 3) return 1;
  const slope = median(pairwiseSlopes(y));
  const detrended = y.map((v, i) => v - (i + 1) * slope);
  const r = acf(averageRanks(detrended), n - 1);
  if (!r) return 1;
  const band = Z_975 / Math.sqrt(n);
  let sum = 0;
  for (let k = 1; k < n; k += 1) {
    const rk = r[k]!;
    if (Math.abs(rk) > band) sum += (n - k) * (n - k - 1) * (n - k - 2) * rk;
  }
  const factor = 1 + (2 / (n * (n - 1) * (n - 2))) * sum;
  // pyMannKendall would let a non-positive factor through (negative variance → NaN). Falling back
  // to the uncorrected variance is the conservative choice and keeps every output finite.
  return Number.isFinite(factor) && factor > 0 ? factor : 1;
}

/**
 * Mann-Kendall trend test. Non-finite values are dropped first (pyMannKendall drops NaN the same
 * way). With `hamedRao: true` the variance gets the autocorrelation correction. `p` is two-sided,
 * from the continuity-corrected z. Degenerate input (n < 3, all ties) gives z = 0 and p = 1.
 */
export function mannKendall(input: readonly number[], opts: { hamedRao?: boolean } = {}): MannKendallResult {
  const y = input.filter((v) => Number.isFinite(v));
  const n = y.length;
  const s = mkScore(y);
  let varS = n >= 2 ? tieCorrectedVariance(y) : 0;
  if (opts.hamedRao && varS > 0) varS *= hamedRaoFactor(y);
  let z = 0;
  if (varS > 0) {
    if (s > 0) z = (s - 1) / Math.sqrt(varS);
    else if (s < 0) z = (s + 1) / Math.sqrt(varS);
  }
  return { s, varS, z, p: twoSidedP(z), n };
}
