// Cuántos negocios de un rubro sostiene una zona, aprendido de las demás zonas: una regresión de Poisson.
//
// Contar sólo habitantes no alcanza. Medido el 30/12/2026 sobre 140 zonas, dejando afuera la que se predice: sumar
// cuánto comercio de otros rubros ya tiene la zona baja el error de 10,1 a 4,0 en dentistas, de 6,4 a 2,4 en peluquerías
// y de 4,6 a 2,0 en ópticas; sumar cuánta gente vive alrededor, de 1,8 a 1,4 en gomerías y a 3,4 en dentistas.

/** Resuelve A·x = b por eliminación de Gauss. A es chica, simétrica y tiene algo sumado en la diagonal. */
export function solve(matrix: readonly (readonly number[])[], right: readonly number[]): number[] {
  const rows = matrix.map((row, i) => [...row, right[i]]);
  const size = rows.length;
  for (let i = 0; i < size; i++) {
    let pivot = i;
    for (let j = i + 1; j < size; j++) if (Math.abs(rows[j][i]) > Math.abs(rows[pivot][i])) pivot = j;
    [rows[i], rows[pivot]] = [rows[pivot], rows[i]];
    for (let j = 0; j < size; j++) {
      if (j === i) continue;
      const factor = rows[j][i] / rows[i][i];
      for (let k = i; k <= size; k++) rows[j][k] -= factor * rows[i][k];
    }
  }
  return rows.map((row, i) => row[size] / row[i]);
}

const RIDGE = 1e-3;
const predict = (row: readonly number[], weights: readonly number[]): number =>
  Math.exp(Math.max(-20, Math.min(20, row.reduce((sum, value, i) => sum + value * weights[i], 0))));

/** `rows` sin la constante, que se agrega acá. */
export function fitPoisson(rows: readonly (readonly number[])[], counts: readonly number[]): (row: readonly number[]) => number {
  const full = rows.map(row => [1, ...row]);
  const size = full[0].length;
  const weights = new Array<number>(size).fill(0);
  weights[0] = Math.log(counts.reduce((sum, value) => sum + value, 0) / counts.length + 1e-9);
  for (let step = 0; step < 60; step++) {
    const slope = weights.map(weight => -RIDGE * weight);
    const curve = weights.map((_, i) => weights.map((__, j) => (i === j ? RIDGE : 0)));
    full.forEach((row, n) => {
      const mean = predict(row, weights);
      for (let i = 0; i < size; i++) {
        slope[i] += row[i] * (counts[n] - mean);
        for (let j = 0; j < size; j++) curve[i][j] += row[i] * row[j] * mean;
      }
    });
    const move = solve(curve, slope);
    move.forEach((value, i) => (weights[i] += Math.max(-1, Math.min(1, value))));
    if (move.every(value => Math.abs(value) < 1e-8)) break;
  }
  return row => predict([1, ...row], weights);
}

export interface Expectation {
  expected: number;
  /** (hay − debería) / lo que varía de una zona a otra parecida. */
  score: number;
}
/** Lo que debería tener cada zona según las OTRAS: ninguna se compara consigo misma. */
export function expectations(rows: readonly (readonly number[])[], counts: readonly number[]): Expectation[] {
  const expected = rows.map((row, out) => fitPoisson(rows.filter((_, i) => i !== out), counts.filter((_, i) => i !== out))(row));
  // Los negocios se juntan más de lo que dice el azar: sin esto, cualquier diferencia parecería un hueco.
  const spread = Math.max(1, counts.reduce((sum, count, i) => sum + (count - expected[i]) ** 2 / expected[i], 0) / (counts.length - rows[0].length - 1));
  return expected.map((value, i) => ({ expected: value, score: (counts[i] - value) / Math.sqrt(spread * value) }));
}
