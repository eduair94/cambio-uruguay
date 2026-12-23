// La cuenta de la rúbrica: de cinco notas a un puntaje y a un camino. Pura, sin IA: cambiar un peso
// no obliga a volver a evaluar nada.
import { DIMENSIONS, type Dimension, type Evaluation, type Path, type Scores } from "./types";

/** Cuánto pesa cada nota. Suma 100. La página publica esta misma tabla (app/utils/incubatedIdeas.ts). */
export const WEIGHTS: Readonly<Record<Dimension, number>> = {
  demanda: 30,
  ia: 25,
  espacio: 20,
  capital: 15,
  permisos: 10,
};

const MAX_NOTE = 3;
/** Desde acá una idea sin barreras de plata ni de permisos se puede salir a probar. */
export const TRY_NOW_SCORE = 65;

export function scoreOf(scores: Scores): number {
  const total = DIMENSIONS.reduce((sum, id) => sum + (WEIGHTS[id] * scores[id]) / MAX_NOTE, 0);
  return Math.round(total);
}

export function pathOf(evaluation: Pick<Evaluation, "scores" | "momentPassed">): Path {
  const { scores, momentPassed } = evaluation;
  if (momentPassed) return "paso";
  if (scores.capital <= 1 || scores.permisos <= 1) return "invertir";
  return scoreOf(scores) >= TRY_NOW_SCORE ? "probar" : "vender";
}
