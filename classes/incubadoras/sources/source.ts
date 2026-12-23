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

/** Un conteo que acompaña a la lista: si falla, la corrida sigue sin él. */
export async function optionalCount(label: string, read: () => Promise<number>): Promise<number | null> {
  try {
    return await read();
  } catch (error) {
    console.warn(`[incubadoras] sin el conteo de «${label}»: ${(error as Error).message}`);
    return null;
  }
}
