// La referencia externa de medidas: la de la generación del modelo según Wikipedia en inglés.
//
// Hace falta porque las fichas de Mercado Libre, que son la única otra fuente, están mal para
// modelos ENTEROS: cada vendedor toma la misma plantilla, así que el consenso las confirma.
// Medido el 2026-12-03 sobre 21.113 avisos: la ficha del Celerio dice 4,76 m (mide 3,60), la del
// Honda Ridgeline 4,29 (mide 5,34), la del 208 nuevo sigue con el largo del anterior.
//
// La tabla (./dimensionReference.ts) se genera con `npm run car_reference` y se revisa a mano: los
// modelos cuya versión del Mercosur es otro auto con el mismo nombre están excluidos ahí.
import type { CarBodyType } from "../bodyType";
import { CAR_DIMENSION_REFERENCE } from "./dimensionReference";
import type { ReferenceMeasures } from "./infobox";

/** Carrocería ("*" = cualquiera), desde, hasta, largo, ancho, alto, entre ejes, artículo. */
export type ReferenceRow = readonly [CarBodyType | "*", number, number, number, number | null, number, number | null, string];

/** `doors`: el modelo que se vende en dos largos según las puertas tiene filas propias ("modelo/3"). */
export function referenceDimensions(marketSlug: string, year: number, body: CarBodyType | null | undefined, doors?: number | null): ReferenceMeasures | null {
  const rows = CAR_DIMENSION_REFERENCE[`${marketSlug}/${doors}`] ?? CAR_DIMENSION_REFERENCE[marketSlug];
  const row = rows?.find(item => item[0] === (body ?? "*") && item[1] <= year && year <= item[2]);
  if (!row) return null;
  const [, , , lengthMm, widthMm, heightMm, wheelbaseMm, article] = row;
  return { lengthMm, widthMm, heightMm, wheelbaseMm, article };
}
