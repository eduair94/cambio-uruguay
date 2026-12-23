import type { Http } from "../http";
import type { ProjectSheet, SourceCounts, SourceId } from "../types";

/** Un organismo que publica qué proyectos se detuvieron. Sumar otro es escribir uno de estos. */
export interface IdeaSource {
  id: SourceId;
  /** Las direcciones de las fichas, y cuántos proyectos hay en cada estado. */
  readList(http: Http): Promise<{ urls: string[]; counts: SourceCounts }>;
  /** `null` si la ficha existe pero no explica el proyecto. Lanza si la página no es una ficha. */
  parseSheet(html: string, url: string): ProjectSheet | null;
}

export const tidy = (text: string): string => text.replace(/\s+/g, " ").trim();

const simple = (text: string): string => tidy(text).toLowerCase();

const ORGANIZATION = /[&!]|(?<!\p{L})(?:s\.?a\.?s?\.?|s\.?r\.?l\.?|co\.|global|fundaci[oó]n|c[aá]mara|incubadora|cowork)(?!\p{L})/iu;

/** Quiénes lo hicieron. La fuente a veces anota ahí una empresa o una institución: no son personas. */
export function peopleIn(raw: string, projectName: string): string[] {
  return raw
    .split(/[,:]/)
    .map(tidy)
    .filter(person => person && !ORGANIZATION.test(person) && !simple(projectName).includes(simple(person)));
}

/** Un conteo que acompaña a la lista: si falla, la corrida sigue sin él. */
export async function optionalCount(label: string, read: () => Promise<number>): Promise<number | null> {
  try {
    return await read();
  } catch (error) {
    console.warn(`[incubadoras] sin el conteo de «${label}»: ${(error as Error).message}`);
    return null;
  }
}
