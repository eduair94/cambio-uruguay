// Pendiente de Theil-Sen: la mediana de las pendientes entre todos los pares. Resiste hasta ~29 %
// de puntos aberrantes, que es lo que la vuelve útil sobre medianas de avisos (un día con un lote
// raro no mueve el ritmo).

export function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  // Float64Array sorts numerically and much faster than Array#sort with a comparator; it matters
  // because the validation simulations take thousands of medians of ~4.000 pairwise slopes.
  const sorted = Float64Array.from(values).sort();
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

/** k-th smallest (0-based) of `a`, reordering `a` in place (Hoare quickselect, median-of-three). */
function selectInPlace(a: Float64Array, k: number): number {
  let lo = 0;
  let hi = a.length - 1;
  while (hi > lo) {
    const mid = (lo + hi) >> 1;
    // Median of three as pivot keeps sorted input (slopes of a clean line) away from O(n²).
    const x = a[lo]!;
    const y = a[mid]!;
    const z = a[hi]!;
    const pivot = x < y ? (y < z ? y : x < z ? z : x) : x < z ? x : y < z ? z : y;
    let i = lo;
    let j = hi;
    while (i <= j) {
      while (a[i]! < pivot) i += 1;
      while (a[j]! > pivot) j -= 1;
      if (i <= j) {
        const tmp = a[i]!;
        a[i] = a[j]!;
        a[j] = tmp;
        i += 1;
        j -= 1;
      }
    }
    if (k <= j) hi = j;
    else if (k >= i) lo = i;
    else return a[k]!;
  }
  return a[k]!;
}

/**
 * Median of the pairwise slopes, without building a JS array or sorting: the validation
 * simulations take tens of thousands of them. Same value as `median(pairwiseSlopes(y, x))`.
 */
export function senSlope(y: readonly number[], x?: readonly number[]): number {
  const n = y.length;
  const buf = new Float64Array((n * (n - 1)) / 2);
  let m = 0;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 1; j < n; j += 1) {
      const dx = x ? x[j]! - x[i]! : j - i;
      if (dx !== 0) buf[m++] = (y[j]! - y[i]!) / dx;
    }
  }
  if (m === 0) return 0;
  const a = buf.subarray(0, m);
  const mid = m >> 1;
  const upper = selectInPlace(a, mid);
  if (m % 2 === 1) return upper;
  // After selecting `mid`, everything left of it is ≤ it: the lower middle is their maximum.
  let lower = Number.NEGATIVE_INFINITY;
  for (let i = 0; i < mid; i += 1) if (a[i]! > lower) lower = a[i]!;
  return (lower + upper) / 2;
}

/**
 * Theil-Sen line. `x` defaults to the input positions 0..n-1. A pair (x_i, y_i) with a non-finite
 * member is dropped as a whole, so x stays aligned with y (and without x, every value keeps its
 * original position). Slope = median of pairwise slopes (0 when no pair has distinct x);
 * intercept = median(y - slope·x) (0 for an empty series).
 */
export function theilSen(y: readonly number[], x?: readonly number[]): { slope: number; intercept: number } {
  if (x && x.length !== y.length) throw new Error("theilSen: x and y lengths differ");
  const ys: number[] = [];
  const xs: number[] = [];
  for (let i = 0; i < y.length; i += 1) {
    const xi = x ? x[i]! : i;
    if (Number.isFinite(y[i]) && Number.isFinite(xi)) {
      ys.push(y[i]!);
      xs.push(xi);
    }
  }
  const slope = senSlope(ys, xs);
  const residuals = ys.map((v, i) => v - slope * xs[i]!);
  return { slope, intercept: median(residuals) };
}
