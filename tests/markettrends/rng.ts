// Generadores sembrados SÓLO para tests: una serie simulada tiene que dar lo mismo en cada corrida,
// si no un test estadístico pasa o falla según la suerte. mulberry32 es el PRNG de 32 bits de
// Tommy Ettinger; gaussian es Box-Muller sobre él.

export type Rng = () => number;

/** Uniform [0, 1) generator, deterministic for a given seed. */
export function mulberry32(seed: number): Rng {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Standard normal draw (Box-Muller). */
export function gaussian(rng: Rng): number {
  let u = 0;
  while (u === 0) u = rng();
  const v = rng();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}
