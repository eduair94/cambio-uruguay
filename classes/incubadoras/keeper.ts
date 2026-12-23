// Lo que escribió la IA sobre cada ficha (la evaluación, la investigación) vale mientras el texto de la ficha
// no cambie. El job no le pregunta a nadie: usa lo que hay y anota lo que falta, que se completa por tandas con
// `npm run incubadoras_review` (Claude CLI, con el plan) y se lee antes de publicarse.
import { projectKey, type ProjectSheet } from "./types";

export interface KeeperOptions<T> {
  /** La huella de lo que se preguntó: si no coincide con la guardada, la respuesta es de otro texto. */
  hashOf: (sheet: ProjectSheet) => string;
  dayOf: (record: T) => string;
  /** La tanda revisada a mano, por clave de proyecto. */
  reviewed: Readonly<Record<string, T>>;
}

export interface Keeper<T> {
  recordFor(sheet: ProjectSheet, stored: T | null | undefined): T | null;
  /** Las claves de los proyectos sin respuesta para su texto de hoy. */
  readonly pending: readonly string[];
}

export function keeper<T extends { hash: string }>({ hashOf, dayOf, reviewed }: KeeperOptions<T>): Keeper<T> {
  const pending: string[] = [];
  return {
    pending,
    recordFor(sheet, stored) {
      const key = projectKey(sheet.source, sheet.slug);
      const hash = hashOf(sheet);
      // La más nueva gana; el mismo día gana la revisada, que es como se corrige una ya publicada.
      const current = [reviewed[key], stored]
        .filter((record): record is T => record?.hash === hash)
        .sort((a, b) => dayOf(b).localeCompare(dayOf(a)))[0];
      if (current) return current;
      pending.push(key);
      // Con el texto cambiado, la anterior sigue publicada hasta que llegue la nueva.
      return stored ?? null;
    },
  };
}
