// Pendiente de Theil-Sen: la mediana de las pendientes entre todos los pares. Resiste hasta ~29 %
// de puntos aberrantes, que es lo que la vuelve útil sobre medianas de avisos (un día con un lote
// raro no mueve el ritmo).

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Pairwise slopes (y_j - y_i) / (x_j - x_i), j > i, skipping pairs with equal x. */
export function pairwiseSlopes(y: readonly number[], x?: readonly number[]): number[] {
  const slopes: number[] = [];
  for (let i = 0; i < y.length; i += 1) {
    for (let j = i + 1; j < y.length; j += 1) {
      const dx = x ? x[j]! - x[i]! : j - i;
      if (dx !== 0) slopes.push((y[j]! - y[i]!) / dx);
    }
  }
  return slopes;
}

/**
 * Theil-Sen line. `x` defaults to 0..n-1. Slope = median of pairwise slopes (0 when no pair has
 * distinct x); intercept = median(y - slope·x) (0 for an empty series).
 */
export function theilSen(y: readonly number[], x?: readonly number[]): { slope: number; intercept: number } {
  if (x && x.length !== y.length) throw new Error("theilSen: x and y lengths differ");
  const slope = median(pairwiseSlopes(y, x));
  const residuals = y.map((v, i) => v - slope * (x ? x[i]! : i));
  return { slope, intercept: median(residuals) };
}
