// Función de distribución de la normal estándar en doble precisión, algoritmo de Hart (1968) en la
// forma de G. West, "Better approximations to cumulative normal functions" (2005): error absoluto
// del orden de 1e-15, y la cola se calcula directa (no como 1 - algo), así que un p chico no se
// pierde por cancelación.

const SQRT_2PI = 2.506628274631;

/** P(Z <= z) for a standard normal Z. NaN maps to 0.5 so callers never propagate NaN. */
export function normalCdf(z: number): number {
  if (Number.isNaN(z)) return 0.5;
  const x = Math.abs(z);
  let tail: number;
  if (x > 37) {
    tail = 0;
  } else {
    const e = Math.exp((-x * x) / 2);
    if (x < 7.07106781186547) {
      let num = 3.52624965998911e-2 * x + 0.700383064443688;
      num = num * x + 6.37396220353165;
      num = num * x + 33.912866078383;
      num = num * x + 112.079291497871;
      num = num * x + 221.213596169931;
      num = num * x + 220.206867912376;
      let den = 8.83883476483184e-2 * x + 1.75566716318264;
      den = den * x + 16.064177579207;
      den = den * x + 86.7807322029461;
      den = den * x + 296.564248779674;
      den = den * x + 637.333633378831;
      den = den * x + 793.826512519948;
      den = den * x + 440.413735824752;
      tail = (e * num) / den;
    } else {
      let b = x + 0.65;
      b = x + 4 / b;
      b = x + 3 / b;
      b = x + 2 / b;
      b = x + 1 / b;
      tail = e / b / SQRT_2PI;
    }
  }
  return z > 0 ? 1 - tail : tail;
}

/** Two-sided p-value of a z statistic, in [0, 1]. NaN gives 1 (no evidence). */
export function twoSidedP(z: number): number {
  if (Number.isNaN(z)) return 1;
  return Math.min(1, 2 * normalCdf(-Math.abs(z)));
}
