// Qué pide una pregunta de compra de autos, ya sin la persona ni sus palabras: sólo los requisitos.
//
// UNA PÁGINA POR INTENCIÓN, NO POR HILO. «Automático 2020 por menos de 10 mil» y «busco automático,
// tope 9.800, de 2020 para acá» son la misma pregunta. Los montos y los kilómetros se llevan al
// escalón más cercano y el slug sale de los requisitos en un orden fijo, así los dos hilos caen en la
// misma URL. Una página por hilo sería contenido repetido a escala, que es lo que Google castiga.
//
// Puro: sin red, sin base.
import type { PublicCarBodyType, PublicCarFuel, PublicCarTransmission } from "../autos/publicTypes";

export const QUESTION_BODIES = ["sedan", "hatchback", "suv", "pickup", "rural", "furgon", "monovolumen"] as const satisfies readonly PublicCarBodyType[];
export const QUESTION_FUELS = ["nafta", "diesel", "electrico", "hibrido"] as const satisfies readonly PublicCarFuel[];
export const QUESTION_TRANSMISSIONS = ["manual", "automatica"] as const satisfies readonly PublicCarTransmission[];

export type QuestionBody = (typeof QUESTION_BODIES)[number];
export type QuestionFuel = (typeof QUESTION_FUELS)[number];
export type QuestionTransmission = (typeof QUESTION_TRANSMISSIONS)[number];

export interface CarQuestionCriteria {
  /** `marketSlug` del catálogo («honda-civic»), o null: cualquier modelo. */
  model: string | null;
  body: QuestionBody | null;
  fuel: QuestionFuel | null;
  transmission: QuestionTransmission | null;
  yearMin: number | null;
  kmMax: number | null;
  priceMax: number | null;
}

export const EMPTY_CRITERIA: CarQuestionCriteria = Object.freeze({
  model: null,
  body: null,
  fuel: null,
  transmission: null,
  yearMin: null,
  kmMax: null,
  priceMax: null,
});

/** Los presupuestos que tienen página, en dólares. El siguiente escalón es también «si estirás». */
export const PRICE_STEPS = [
  4_000, 5_000, 6_000, 7_000, 8_000, 9_000, 10_000, 12_000, 15_000, 18_000, 20_000, 25_000, 30_000, 35_000, 40_000, 50_000,
] as const;
export const KM_STEPS = [30_000, 50_000, 80_000, 100_000, 150_000, 200_000] as const;
/** Los topes que ya tienen página propia: `CAR_BUDGETS` de app/utils/carBudget.ts (test de paridad). */
export const BUDGET_PAGES = [6_000, 10_000, 15_000, 20_000, 30_000] as const;

const nearest = (value: number, steps: readonly number[]): number =>
  steps.reduce((best, step) => (Math.abs(step - value) < Math.abs(best - value) ? step : best));

/** El escalón más cercano, o null si el número no puede ser el de un auto (o no es un número). */
export function snapPrice(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 3_000 || value > 60_000) return null;
  return nearest(value, PRICE_STEPS);
}

export function snapKm(value: unknown): number | null {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 10_000 || value > 300_000) return null;
  return nearest(value, KM_STEPS);
}

export function validYear(value: unknown, currentYear: number): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 1995 && value <= currentYear ? value : null;
}

const BODY_SLUG: Record<QuestionBody, string> = {
  sedan: "autos-sedan",
  hatchback: "autos-hatchback",
  suv: "camionetas-suv",
  pickup: "pick-ups",
  rural: "autos-rurales",
  furgon: "furgones",
  monovolumen: "monovolumenes",
};
const FUEL_SLUG: Record<QuestionFuel, string> = {
  nafta: "a-nafta",
  diesel: "diesel",
  electrico: "electricos",
  hibrido: "hibridos",
};

/** La URL de una búsqueda: los requisitos en orden fijo, sin repetir ninguno. */
export function searchSlug(c: CarQuestionCriteria): string {
  // «camionetas-suv-automaticas», «autos-automaticos»: la concordancia también va en la URL.
  const feminine = c.body === "suv" || c.body === "pickup";
  const single = c.model !== null;
  const parts: string[] = [c.model ?? (c.body ? BODY_SLUG[c.body] : "autos")];
  if (c.fuel) parts.push(feminine ? FUEL_SLUG[c.fuel].replace(/os$/, "as") : single ? FUEL_SLUG[c.fuel].replace(/os$/, "o") : FUEL_SLUG[c.fuel]);
  if (c.transmission === "automatica") parts.push(single ? "automatico" : feminine ? "automaticas" : "automaticos");
  if (c.transmission === "manual") parts.push(single ? "manual" : "manuales");
  if (c.kmMax) parts.push(`hasta-${c.kmMax}-km`);
  if (c.priceMax) parts.push(`hasta-${c.priceMax}-dolares`);
  if (c.yearMin) parts.push(`desde-${c.yearMin}`);
  return parts.join("-");
}

/** Dos o tres modelos, siempre en el mismo orden: «Onix o HB20» y «HB20 o Onix» son una página. */
export const compareSlug = (models: readonly string[]): string => [...models].sort().join("-o-");

const countCriteria = (c: CarQuestionCriteria): number => Object.values(c).filter((value) => value !== null).length;

/**
 * La página del sitio que YA contesta esos requisitos, o null si hace falta una propia. Sin esto la
 * sección competiría con las páginas por presupuesto y por modelo en las mismas búsquedas.
 */
export function coveredBy(c: CarQuestionCriteria): string | null {
  const count = countCriteria(c);
  if (count === 0) return "/que-auto-comprar-uruguay";
  if (count > 1) return null;
  if (c.model) return `/autos-usados-uruguay/precios/${c.model}`;
  if (c.priceMax) return `/autos-usados-uruguay/hasta-${nearest(c.priceMax, BUDGET_PAGES)}-dolares`;
  // Un año o unos kilómetros solos no son una pregunta: es el directorio con un filtro.
  if (c.yearMin || c.kmMax) return "/autos-usados-uruguay";
  return null;
}
