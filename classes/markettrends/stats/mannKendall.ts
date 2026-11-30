// Mann-Kendall, con la corrección de Hamed y Rao (1998) para series autocorrelacionadas. Sigue la
// semántica de `original_test` y `hamed_rao_modification_test` de pyMannKendall:
//  - S = Σ sign(y_j - y_i); Var(S) con corrección por empates; z con corrección de continuidad.
//  - Hamed-Rao: se quita la tendencia con la pendiente de Sen (y_i - (i+1)·pendiente), se toman los
//    rangos (promedio en empates), su autocorrelación, y sólo los rezagos con |r_k| fuera de la
//    banda del 95 % (1,96/√n) suman al factor n/n* = 1 + 2/(n(n-1)(n-2)) Σ (n-k)(n-k-1)(n-k-2) r_k.
// Una mediana de precios diaria está autocorrelacionada casi siempre: el test simple declara
// tendencias que no existen.
import { twoSidedP } from "./normal";
import { senSlope } from "./theilSen";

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
  const slope = senSlope(y);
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

export interface MannKendallAr1Result extends MannKendallResult {
  /** Lag-1 autocorrelation of the Sen-detrended series (biased estimator). */
  phi: number;
  /** One-sided 95 % upper bound used for the correction, in [0, AR1_PHI_CAP]. */
  phiUpper: number;
  /** Var(S) inflation factor, ≥ 1. */
  factor: number;
}

/** One-sided 95 % normal quantile. */
const Z_95 = 1.6448536269514722;
/** At φ → 1 the factor diverges; 0.995 already makes a 90-day window worth ~1 independent point. */
const AR1_PHI_CAP = 0.995;

/**
 * Mann-Kendall with the variance correction of Yue y Wang (2004) for an AR(1) error, made
 * conservative ON PURPOSE: Var(S) is multiplied by n/n* = 1 + 2·Σ_{k=1}^{n-1} (1 - k/n)·φ^k, with φ
 * NOT the estimate but its one-sided 95 % upper bound — the bias-corrected lag-1 autocorrelation of
 * the Sen-detrended series, r + (1 + 3r)/n (Marriott-Pope), plus 1,645·√((1 - r²)/n), clamped to
 * [0, 0.995]. A negative autocorrelation never deflates the variance.
 *
 * Why the bound and not φ̂: in 30–90 days a φ of 0.9 is estimated near 0.7, and every test that
 * plugs in the estimate (Hamed-Rao, TFPW, this same correction with φ̂) declared 10–70 % false
 * trends on simulated AR(1) series with φ = 0.9; with the bound the false rate stayed ≤ 5,5 % for
 * φ ∈ {0; 0,6; 0,9} and windows of 30/60/90 days. Measurement in classes/markettrends/verdict.ts.
 *
 * Non-finite values are dropped first (positions are those of the remaining values). n < 3 or all
 * ties → z = 0, p = 1.
 */
export function mannKendallAr1(input: readonly number[]): MannKendallAr1Result {
  const y = input.filter((v) => Number.isFinite(v));
  const plain = mannKendall(y);
  const n = y.length;
  if (n < 3 || !(plain.varS > 0)) return { ...plain, z: 0, p: 1, phi: 0, phiUpper: 0, factor: 1 };
  const slope = senSlope(y);
  const r = acf(
    y.map((v, i) => v - i * slope),
    1,
  );
  const phi = r ? r[1]! : 0;
  const corrected = phi + (1 + 3 * phi) / n;
  const bound = corrected + Z_95 * Math.sqrt(Math.max(0, 1 - corrected * corrected) / n);
  const phiUpper = Math.min(AR1_PHI_CAP, Math.max(0, bound));
  let sum = 0;
  let power = 1;
  for (let k = 1; k < n; k += 1) {
    power *= phiUpper;
    sum += (1 - k / n) * power;
  }
  const factor = 1 + 2 * sum;
  const varS = plain.varS * factor;
  const s = plain.s;
  const z = s > 0 ? (s - 1) / Math.sqrt(varS) : s < 0 ? (s + 1) / Math.sqrt(varS) : 0;
  return { s, varS, z, p: twoSidedP(z), n, phi, phiUpper, factor };
}
