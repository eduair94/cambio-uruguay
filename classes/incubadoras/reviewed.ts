// La primera tanda de evaluaciones y de investigaciones: las escribió Claude con las mismas preguntas
// del job y se leyeron antes de publicarlas. El job las usa mientras el texto de la ficha no cambie, así
// nadie paga dos veces por la misma respuesta. Para sumar o rehacer entradas: `npm run incubadoras_review`.
import fs from "fs";
import path from "path";
import type { Dossier, EvaluationRecord } from "./types";
import dossiers from "./reviewedDossiers.json";
import evaluations from "./reviewedEvaluations.json";

/** Por clave de proyecto (`cie-ort:<slug>`). */
type ByKey<T> = Record<string, T>;
export interface Reviewed {
  evaluations: ByKey<EvaluationRecord>;
  dossiers: ByKey<Dossier>;
}

export const REVIEWED: Reviewed = {
  evaluations: evaluations as unknown as ByKey<EvaluationRecord>,
  dossiers: dossiers as unknown as ByKey<Dossier>,
};

const FILES: Record<keyof Reviewed, string> = {
  evaluations: "reviewedEvaluations.json",
  dossiers: "reviewedDossiers.json",
};

/** Reescribe el archivo entero, ordenado por clave para que el diff sea legible. */
export function saveReviewed<K extends keyof Reviewed>(kind: K, records: Reviewed[K]): void {
  const sorted = Object.fromEntries(Object.entries(records).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(path.resolve(__dirname, FILES[kind]), `${JSON.stringify(sorted, null, 2)}\n`);
}
