// Test de deriva para series que son casi un paseo al azar (cotizaciones): media de los
// rendimientos con error estándar de Newey-West (HAC, núcleo de Bartlett). Equivale a
// `OLS(r, 1).fit(cov_type="HAC", cov_kwds={"maxlags": L})` de statsmodels sin corrección por
// muestra chica, con p de la normal (use_t=False, el default de statsmodels para HAC).
//
// `pFixedB` es el p que usa el veredicto: con la regla de Newey-West el rezago es 3 a 30 días, y la
// normal le da al t un tamaño real de 8-10 % (medido sobre paseos al azar de σ = 0,004 diario). La
// teoría "fixed-b" de Kiefer y Vogelsang (2005) da el valor crítico correcto para b = M/T (M = L + 1,
// el ancho de banda del núcleo de Bartlett): cv(b) = 1,96 + 2,9694·b + 0,4160·b² − 0,5324·b³. El p se
// obtiene reescalando t por 1,96/cv(b), exacto en el 5 % y aproximado lejos de él.
import { twoSidedP } from "./normal";

export interface DriftResult {
  mean: number;
  se: number;
  t: number;
  /** Normal p (statsmodels HAC default). */
  p: number;
  /** p with the fixed-b critical value (Kiefer-Vogelsang 2005, Bartlett kernel). ≥ p. */
  pFixedB: number;
  /** Bartlett lag L actually used. */
  lag: number;
  n: number;
}

const Z_975 = 1.959963984540054;

/** Two-sided 5 % fixed-b critical value of the Bartlett-kernel t statistic, b = bandwidth / n. */
export function fixedBCriticalValue(b: number): number {
  const x = Math.max(0, b);
  return Z_975 + 2.9694 * x + 0.416 * x * x - 0.5324 * x * x * x;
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
  if (n === 0) return { mean: 0, se: 0, t: 0, p: 1, pFixedB: 1, lag: 0, n };
  // Shifted mean: exact for a constant series (so its residuals are exactly 0) and better
  // conditioned than a plain sum.
  const r0 = r[0]!;
  let shifted = 0;
  for (const v of r) shifted += v - r0;
  const mean = r0 + shifted / n;
  if (n < 2) return { mean, se: 0, t: 0, p: 1, pFixedB: 1, lag: 0, n };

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
    return mean === 0
      ? { mean, se: 0, t: 0, p: 1, pFixedB: 1, lag: L, n }
      : { mean, se: 0, t: Math.sign(mean) * Number.MAX_VALUE, p: 0, pFixedB: 0, lag: L, n };
  }
  const t = mean / se;
  const pFixedB = twoSidedP((t * Z_975) / fixedBCriticalValue((L + 1) / n));
  return { mean, se, t, p: twoSidedP(t), pFixedB, lag: L, n };
}
