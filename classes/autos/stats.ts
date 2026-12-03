/** Quantile of values that do not all count the same: the cumulative weight is read at the middle of each value. */
export function weightedQuantile(values: readonly number[], weights: readonly number[], p: number): number {
  const order = values.map((value, index) => ({ value, weight: weights[index]! })).sort((a, b) => a.value - b.value);
  const target = p * order.reduce((sum, item) => sum + item.weight, 0);
  let before = 0;
  let previous: { value: number; at: number } | null = null;
  for (const { value, weight } of order) {
    const at = before + weight / 2;
    if (at >= target) return previous ? previous.value + ((value - previous.value) * (target - previous.at)) / (at - previous.at) : value;
    previous = { value, at };
    before += weight;
  }
  return previous?.value ?? NaN;
}

/** Linear-interpolation quantile (the definition the property opportunity engine uses). */
export function quantile(values: readonly number[], p: number): number {
  const sorted = [...values].sort((a, b) => a - b);
  if (!sorted.length) return NaN;
  const index = (sorted.length - 1) * p;
  const lower = Math.floor(index);
  const upper = Math.ceil(index);
  return sorted[lower]! + (sorted[upper]! - sorted[lower]!) * (index - lower);
}
