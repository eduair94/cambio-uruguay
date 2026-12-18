// Una corrida de `currency-photo-facts`: el bucle común de los jobs de fotos (classes/vision/run.ts)
// con lo propio de las viviendas: la normalización del veredicto y el mínimo de fotos.
import { MAX_CONSECUTIVE_NO_ANSWER, runVisionQueue, type ModelAnswer, type VisionRow, type VisionRunDeps, type VisionRunSummary } from "../vision/run";
import { normalizePhotoFacts, type NormalizedPhotoFacts } from "./schema";
import type { PhotoSubject } from "./subjects";

/** Con menos de dos fotos utilizables no hay nada que comparar: se anota y no se paga. */
export const MIN_USABLE_PHOTOS = 2;

export { MAX_CONSECUTIVE_NO_ANSWER };
export type { ModelAnswer };

export type PhotoFactsRow = VisionRow<PhotoSubject, NormalizedPhotoFacts>;
export type RunDeps = Omit<VisionRunDeps<PhotoSubject, NormalizedPhotoFacts>, "normalize" | "minPhotos">;
export type RunSummary = VisionRunSummary;

export function runPhotoFacts(deps: RunDeps): Promise<RunSummary> {
  return runVisionQueue({ ...deps, normalize: normalizePhotoFacts, minPhotos: MIN_USABLE_PHOTOS });
}
