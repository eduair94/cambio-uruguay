// Benjamini-Hochberg (1995): controla la tasa de falsos descubrimientos al testear cientos de
// cohortes en la misma corrida. Igual a `multipletests(p, method="fdr_bh")` de statsmodels.

/** BH-adjusted q-values, in the input order, monotone in p and capped at 1. Non-finite p counts as 1. */
export function benjaminiHochberg(p: readonly number[]): number[] {
  const m = p.length;
  const clean = p.map((v) => (Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1));
  const order = clean.map((v, i) => [v, i] as const).sort((a, b) => a[0] - b[0]);
  const q = new Array<number>(m);
  let running = 1;
  for (let k = m - 1; k >= 0; k -= 1) {
    const [v, i] = order[k]!;
    running = Math.min(running, (v * m) / (k + 1));
    q[i] = running;
  }
  return q;
}
