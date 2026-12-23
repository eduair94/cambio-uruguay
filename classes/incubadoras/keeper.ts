// Lo que escribe la IA sobre cada ficha (la evaluación, la investigación) se paga una vez: vale mientras
// el texto de la ficha no cambie. Un `keeper` decide si alcanza con lo que hay o si hay que preguntar.
import { projectKey, type ProjectSheet } from "./types";

export interface KeeperOptions<T> {
  /** La huella de lo que se preguntó: si no coincide con la guardada, la respuesta es de otro texto. */
  hashOf: (sheet: ProjectSheet) => string;
  dayOf: (record: T) => string;
  /** La tanda revisada a mano, por clave de proyecto. */
  reviewed: Readonly<Record<string, T>>;
  /** `null` si la IA no contestó o si su respuesta no sirve. */
  ask: (sheet: ProjectSheet) => Promise<T | null>;
  /** Preguntas por corrida: una avalancha de fichas no puede gastar de más. */
  budget: number;
  /** Más vieja que este día (YYYY-MM-DD) se pregunta de nuevo si queda presupuesto. */
  staleBefore?: string;
}

export interface Keeper<T> {
  recordFor(sheet: ProjectSheet, stored: T | null | undefined): Promise<T | null>;
  /** Cuántas preguntas hizo. */
  readonly asked: number;
  /** Las fichas sin respuesta vigente: por el tope o porque la IA no contestó. Quedan para la próxima. */
  readonly pending: readonly string[];
}

export function keeper<T extends { hash: string }>(options: KeeperOptions<T>): Keeper<T> {
  const { hashOf, dayOf, reviewed, ask, budget, staleBefore = "" } = options;
  const pending: string[] = [];
  let asked = 0;

  return {
    get asked() {
      return asked;
    },
    pending,
    async recordFor(sheet, stored) {
      const hash = hashOf(sheet);
      // La más nueva gana; el mismo día gana la revisada, que es como se corrige una ya publicada.
      const current = [reviewed[projectKey(sheet.source, sheet.slug)], stored]
        .filter((record): record is T => record?.hash === hash)
        .sort((a, b) => dayOf(b).localeCompare(dayOf(a)))[0];
      if (current && dayOf(current) >= staleBefore) return current;

      if (asked < budget) {
        // Cuenta también la que no sirvió: se pagó igual.
        asked++;
        const fresh = await ask(sheet);
        if (fresh) return fresh;
      }
      if (!current) pending.push(sheet.slug);
      // Con el texto cambiado y sin respuesta nueva, la anterior sigue publicada.
      return current ?? stored ?? null;
    },
  };
}
