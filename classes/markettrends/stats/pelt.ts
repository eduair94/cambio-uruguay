// PELT (Killick, Fearnhead y Eckley 2012): partición óptima con penalización por tramo nuevo y la
// poda estándar (K = 0). Tres costos, todos en la escala de −2·log-verosimilitud gaussiana, así que
// una penalización k·ln(n) es un BIC con k parámetros por tramo:
//  - "normal" (por defecto): media y varianza del tramo, costo m·ln(σ²) — el `CostNormal` de
//    ruptures. El piso de varianza es RELATIVO (1e-6 × la varianza de toda la serie) porque los
//    rendimientos diarios en log tienen varianzas del orden de 1e-5. Ojo: con este costo un tramo
//    CONGELADO (una pizarra o una mediana que no se mueve, varianza 0) sale casi gratis y se vuelve
//    un tramo propio en cuanto dura minSize días; ningún piso razonable lo evita (con piso 1e-1 la
//    ganancia de 14 días congelados ya supera 6·ln 90). Por eso el termómetro NO lo usa.
//  - "mean": cambio de media con varianza conocida, costo Σ(y − ȳ_tramo)²/σ², σ² = (1,4826·MAD)²
//    de toda la serie (la varianza muestral si el MAD es 0). Un tramo de ceros no cambia la media,
//    así que no se separa. Es el de los rendimientos de las cotizaciones.
//  - "linear": recta por tramo (nivel y pendiente) con varianza conocida, costo RSS/σ², σ² = la
//    varianza residual de la recta de toda la serie. Es el de las medianas de mercado en log: un
//    cambio de ritmo es un quiebre de pendiente, y el rendimiento diario de una mediana ruidosa es
//    casi todo ruido de un día al otro (medido: con PELT sobre esos rendimientos el caso "40 días
//    planos + 40 al 3 % mensual" con ruido de 0,3 % no se encontraba nunca; con la recta, el 95 %).
//
// Los valores no finitos se descartan antes, y los índices devueltos son POSICIONES DEL ARREGLO DE
// ENTRADA (el primer punto de cada tramo nuevo), no del arreglo filtrado.

export type PeltCost = "normal" | "mean" | "linear";

export interface PeltOptions {
  minSize: number;
  /** Penalty per new segment. Default 2·ln(n). */
  penalty?: number;
  cost?: PeltCost;
  /** Abscissa for the "linear" cost (e.g. day offsets); defaults to positions. Ignored otherwise. */
  x?: readonly number[];
}

const RELATIVE_VARIANCE_FLOOR = 1e-6;

function medianOf(values: ArrayLike<number>): number {
  const sorted = Float64Array.from(values).sort();
  const mid = sorted.length >> 1;
  return sorted.length % 2 === 1 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/** Segment cost on [s, e) (e exclusive), from O(1) prefix sums; null when nothing can be split. */
function makeCost(y: readonly number[], t: readonly number[], kind: PeltCost): ((s: number, e: number) => number) | null {
  const n = y.length;
  const yMean = y.reduce((a, b) => a + b, 0) / n;
  const tMean = t.reduce((a, b) => a + b, 0) / n;
  const sy = new Float64Array(n + 1);
  const syy = new Float64Array(n + 1);
  const st = new Float64Array(n + 1);
  const stt = new Float64Array(n + 1);
  const sty = new Float64Array(n + 1);
  for (let i = 0; i < n; i += 1) {
    const v = y[i]! - yMean;
    const u = t[i]! - tMean;
    sy[i + 1] = sy[i]! + v;
    syy[i + 1] = syy[i]! + v * v;
    st[i + 1] = st[i]! + u;
    stt[i + 1] = stt[i]! + u * u;
    sty[i + 1] = sty[i]! + u * v;
  }
  const sse = (s: number, e: number): number => {
    const m = e - s;
    const a = sy[e]! - sy[s]!;
    return Math.max(0, syy[e]! - syy[s]! - (a * a) / m);
  };
  const lineSse = (s: number, e: number): number => {
    const m = e - s;
    const a = sy[e]! - sy[s]!;
    const b = st[e]! - st[s]!;
    const vt = stt[e]! - stt[s]! - (b * b) / m;
    const vy = syy[e]! - syy[s]! - (a * a) / m;
    const cty = sty[e]! - sty[s]! - (b * a) / m;
    return Math.max(0, vt > 0 ? vy - (cty * cty) / vt : vy);
  };

  if (kind === "normal") {
    const totalVar = syy[n]! / n;
    if (!(totalVar > 0)) return null;
    const floor = totalVar * RELATIVE_VARIANCE_FLOOR;
    return (s, e) => (e - s) * Math.log(Math.max(sse(s, e) / (e - s), floor));
  }
  if (kind === "mean") {
    const med = medianOf(y);
    const mad = medianOf(y.map((v) => Math.abs(v - med)));
    let sigma2 = (1.4826 * mad) ** 2;
    if (!(sigma2 > 0)) sigma2 = syy[n]! / n;
    if (!(sigma2 > 0)) return null;
    return (s, e) => sse(s, e) / sigma2;
  }
  const sigma2 = lineSse(0, n) / n;
  if (!(sigma2 > 0)) return null;
  return (s, e) => lineSse(s, e) / sigma2;
}

/**
 * Change points of `y`: the input position where each new segment starts (ascending), empty if
 * none. Every segment has at least `minSize` finite points.
 */
export function pelt(input: readonly number[], opts: PeltOptions): number[] {
  const kind = opts.cost ?? "normal";
  const positions: number[] = [];
  const y: number[] = [];
  const t: number[] = [];
  for (let i = 0; i < input.length; i += 1) {
    const xi = kind === "linear" && opts.x ? opts.x[i]! : i;
    if (Number.isFinite(input[i]) && Number.isFinite(xi)) {
      positions.push(i);
      y.push(input[i]!);
      t.push(xi);
    }
  }
  const n = y.length;
  const minSize = Math.max(1, Math.floor(opts.minSize));
  if (n < 2 * minSize) return [];
  const cost = makeCost(y, t, kind);
  if (!cost) return [];

  const beta = opts.penalty ?? 2 * Math.log(n);
  const F = new Float64Array(n + 1).fill(Number.POSITIVE_INFINITY);
  const last = new Int32Array(n + 1);
  F[0] = -beta;
  // Candidate starts of the last segment, compacted in place (no allocation per step).
  const candidates = new Int32Array(n + 1);
  let count = 1; // candidates[0] = 0
  const values = new Float64Array(n + 1);
  for (let end = minSize; end <= n; end += 1) {
    // end - minSize becomes admissible as the start of the last segment ending at `end`.
    const fresh = end - minSize;
    if (fresh >= minSize && Number.isFinite(F[fresh]!)) candidates[count++] = fresh;
    let best = Number.POSITIVE_INFINITY;
    let arg = 0;
    for (let c = 0; c < count; c += 1) {
      const s = candidates[c]!;
      const v = F[s]! + cost(s, end);
      values[s] = v;
      if (v + beta < best) {
        best = v + beta;
        arg = s;
      }
    }
    F[end] = best;
    last[end] = arg;
    let kept = 0;
    for (let c = 0; c < count; c += 1) {
      const s = candidates[c]!;
      if (values[s]! <= best) candidates[kept++] = s;
    }
    count = kept;
  }

  const changes: number[] = [];
  for (let end = n; end > 0; end = last[end]!) {
    if (last[end]! > 0) changes.push(positions[last[end]!]!);
  }
  return changes.reverse();
}
