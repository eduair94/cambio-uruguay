// La primera tanda de evaluaciones: las escribió Claude con la misma rúbrica del job y se leyeron
// antes de publicarlas. El job la usa mientras el texto de la ficha no cambie, así nadie paga dos veces
// por la misma respuesta. Para sumar o rehacer entradas: `npm run incubadoras_review`.
import fs from "fs";
import path from "path";
import type { EvaluationRecord } from "./types";
import data from "./reviewedEvaluations.json";

export type ReviewedEvaluations = Record<string, EvaluationRecord>;

/** Por clave de proyecto (`cie-ort:<slug>`). */
export const REVIEWED = data as unknown as ReviewedEvaluations;

const FILE = path.resolve(__dirname, "reviewedEvaluations.json");

/** Reescribe el archivo entero, ordenado por clave para que el diff sea legible. */
export function saveReviewed(evaluations: ReviewedEvaluations): void {
  const sorted = Object.fromEntries(Object.entries(evaluations).sort(([a], [b]) => a.localeCompare(b)));
  fs.writeFileSync(FILE, `${JSON.stringify(sorted, null, 2)}\n`);
}
