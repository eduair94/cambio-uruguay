// Cuántas facturas lee la IA por día en todo el sitio. Es una función pública y anónima que gasta
// crédito: los límites por IP viven en el app, y esto acota lo que pueden sumar muchas IP. Las
// facturas que se leen del texto del PDF no pasan por acá, no cuestan nada.
import type { CounterLike } from "../ai_custom_prompt";

/** A US$ 0,018 la foto más cara que medimos, menos de US$ 2 por día. */
export const AI_READS_PER_DAY = 100;

const DAY_MS = 86_400_000;
let local = { day: -1, count: 0 };

/**
 * Cuenta una lectura y dice si entra en el día (UTC). Sin Redis cuenta en la memoria del proceso, a
 * diferencia de `takeCustomBudget`, que deja pasar todo: acá el peor caso es el tope por proceso.
 */
export async function takeAiRead(
  redis: CounterLike | null,
  at: Date = new Date(),
  perDay: number = AI_READS_PER_DAY
): Promise<boolean> {
  const day = Math.floor(at.getTime() / DAY_MS);
  if (redis) {
    try {
      const key = `utebill:ai:${day}`;
      const count = await redis.incr(key);
      if (count === 1) await redis.expire(key, 90_000);
      return count <= perDay;
    } catch {
      // Redis se cayó en el medio: se sigue con la cuenta del proceso.
    }
  }
  if (local.day !== day) local = { day, count: 0 };
  local.count += 1;
  return local.count <= perDay;
}

/** Sólo para los tests. */
export function resetLocalAiReads(): void {
  local = { day: -1, count: 0 };
}
