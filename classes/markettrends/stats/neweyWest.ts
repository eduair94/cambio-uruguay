// Test de deriva para series que son casi un paseo al azar (cotizaciones): media de los
// rendimientos con error estándar de Newey-West (HAC, núcleo de Bartlett). Equivale a
// `OLS(r, 1).fit(cov_type="HAC", cov_kwds={"maxlags": L})` de statsmodels sin corrección por
// muestra chica, con p de la normal (use_t=False, el default de statsmodels para HAC).
import { twoSidedP } from "./normal";

export interface DriftResult {
  mean: number;
  se: number;
  t: number;
  p: number;
  n: number;
}

/** Newey-West (1994) rule of thumb: floor(4·(n/100)^(2/9)). */
export function defaultNeweyWestLag(n: number): number {
  return n > 0 ? Math.floor(4 * Math.pow(n / 100, 2 / 9)) : 0;
}

/**
 * Drift test. Non-finite returns are dropped. Zero variance: mean ≠ 0 → p = 0 (t = ±MAX_VALUE so
 * the result stays finite and JSON-safe), mean = 0 → p = 1. n < 2 → se = 0, t = 0, p = 1.
 */
export function driftTest(input: readonly number[], lag?: number): DriftResult {
  const r = input.filter((v) => Number.isFinite(v));
  const n = r.length;
  if (n === 0) return { mean: 0, se: 0, t: 0, p: 1, n };
  // Shifted mean: exact for a constant series (so its residuals are exactly 0) and better
  // conditioned than a plain sum.
  const r0 = r[0]!;
  let shifted = 0;
  for (const v of r) shifted += v - r0;
  const mean = r0 + shifted / n;
  if (n < 2) return { mean, se: 0, t: 0, p: 1, n };

  const e = r.map((v) => v - mean);
  const L = Math.max(0, Math.min(n - 1, Math.floor(lag ?? defaultNeweyWestLag(n))));
  let s = 0;
  for (const v of e) s += v * v;
  s /= n;
  for (let j = 1; j <= L; j += 1) {
    let g = 0;
    for (let t = j; t < n; t += 1) g += e[t]! * e[t - j]!;
    s += 2 * (1 - j / (L + 1)) * (g / n);
  }
  const se = Math.sqrt(Math.max(0, s) / n);
  if (!(se > 0)) {
    return mean === 0 ? { mean, se: 0, t: 0, p: 1, n } : { mean, se: 0, t: Math.sign(mean) * Number.MAX_VALUE, p: 0, n };
  }
  const t = mean / se;
  return { mean, se, t, p: twoSidedP(t), n };
}
