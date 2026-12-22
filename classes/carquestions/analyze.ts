// La respuesta de cada pregunta, calculada una vez por día sobre los avisos vigentes del directorio.
//
// El catálogo entero (~20.000 avisos, sólo los campos de abajo) se lee UNA vez y cada pregunta se
// filtra en memoria: la página no calcula nada cuando alguien la abre.
//
// Puro: sin red, sin base.
import { type CarQuestionCriteria, KM_STEPS, PRICE_STEPS } from "./criteria";

export interface CatalogRow {
  marketSlug: string;
  brand: string;
  model: string;
  year: number;
  km: number | null;
  priceUsd: number;
  transmission: string | null;
  fuel: string | null;
  body: string | null;
  sellerType: string | null;
  dealerName: string | null;
}

export interface QuestionModelRow {
  marketSlug: string;
  brand: string;
  model: string;
  adverts: number;
  medianUsd: number;
  yearFrom: number;
  yearTo: number;
  medianKm: number | null;
}

export interface QuestionYearRow {
  year: number;
  adverts: number;
  medianUsd: number;
  medianKm: number | null;
}

export type RelaxKey = "priceMax" | "yearMin" | "kmMax" | "transmission" | "fuel" | "body";

export interface QuestionRelaxation {
  key: RelaxKey;
  /** El valor nuevo del requisito, o null si directamente se saca. */
  to: number | null;
  /** Avisos con ese requisito aflojado y los demás igual. */
  total: number;
}

export interface QuestionSeller {
  name: string;
  adverts: number;
}

export interface QuestionSummary {
  total: number;
  dealers: number;
  privates: number;
  medianUsd: number | null;
  models: QuestionModelRow[];
  /** Sólo cuando la pregunta es por UN modelo: ahí la tabla útil es por año. */
  years: QuestionYearRow[];
  sellers: QuestionSeller[];
  relaxations: QuestionRelaxation[];
}

/** Debajo de esto un modelo es un aviso suelto, no una respuesta. */
export const MODEL_MIN_ADVERTS = 3;
const YEAR_MIN_ADVERTS = 2;
const SELLER_MIN_ADVERTS = 2;
const MODELS_MAX = 12;
const SELLERS_MAX = 8;
const RELAX_YEARS = 3;
/** Con menos avisos la página existe, pero no contesta: queda fuera del índice y del sitemap. */
export const INDEX_MIN_ADVERTS = 8;
export const INDEX_MIN_MODELS = 2;

export function median(values: readonly number[]): number | null {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : Math.round((sorted[middle - 1]! + sorted[middle]!) / 2);
}

/** Los mismos cortes que `carsMatch` (app/utils/cars.ts): un aviso sin el dato no cumple el filtro. */
export function matches(row: CatalogRow, c: CarQuestionCriteria): boolean {
  return (
    (c.model === null || row.marketSlug === c.model) &&
    (c.body === null || row.body === c.body) &&
    (c.fuel === null || row.fuel === c.fuel) &&
    (c.transmission === null || row.transmission === c.transmission) &&
    (c.yearMin === null || row.year >= c.yearMin) &&
    (c.kmMax === null || (row.km !== null && row.km <= c.kmMax)) &&
    (c.priceMax === null || row.priceUsd <= c.priceMax)
  );
}

function groupBy<K>(rows: readonly CatalogRow[], keyOf: (row: CatalogRow) => K): Map<K, CatalogRow[]> {
  const groups = new Map<K, CatalogRow[]>();
  for (const row of rows) {
    const key = keyOf(row);
    const group = groups.get(key);
    if (group) group.push(row);
    else groups.set(key, [row]);
  }
  return groups;
}

const medianPrice = (rows: readonly CatalogRow[]): number => median(rows.map((row) => row.priceUsd))!;
const medianKm = (rows: readonly CatalogRow[]): number | null =>
  median(rows.map((row) => row.km).filter((km): km is number => km !== null));

function modelRows(rows: readonly CatalogRow[]): QuestionModelRow[] {
  return [...groupBy(rows, (row) => row.marketSlug)]
    .filter(([, group]) => group.length >= MODEL_MIN_ADVERTS)
    .map(([marketSlug, group]) => ({
      marketSlug,
      brand: group[0]!.brand,
      model: group[0]!.model,
      adverts: group.length,
      medianUsd: medianPrice(group),
      yearFrom: Math.min(...group.map((row) => row.year)),
      yearTo: Math.max(...group.map((row) => row.year)),
      medianKm: medianKm(group),
    }))
    .sort((a, b) => b.adverts - a.adverts || a.medianUsd - b.medianUsd || a.marketSlug.localeCompare(b.marketSlug))
    .slice(0, MODELS_MAX);
}

function yearRows(rows: readonly CatalogRow[]): QuestionYearRow[] {
  return [...groupBy(rows, (row) => row.year)]
    .filter(([, group]) => group.length >= YEAR_MIN_ADVERTS)
    .map(([year, group]) => ({ year, adverts: group.length, medianUsd: medianPrice(group), medianKm: medianKm(group) }))
    .sort((a, b) => b.year - a.year);
}

/** Las automotoras con más avisos que cumplen: dónde mirar primero. Nunca un particular por su nombre. */
function sellerRows(rows: readonly CatalogRow[]): QuestionSeller[] {
  const dealers = rows.filter((row) => row.sellerType === "dealer" && row.dealerName?.trim());
  return [...groupBy(dealers, (row) => row.dealerName!.trim().toLowerCase())]
    .filter(([, group]) => group.length >= SELLER_MIN_ADVERTS)
    .map(([, group]) => ({ name: group[0]!.dealerName!.trim(), adverts: group.length }))
    .sort((a, b) => b.adverts - a.adverts || a.name.localeCompare(b.name, "es"))
    .slice(0, SELLERS_MAX);
}

/** El requisito aflojado un paso: el escalón siguiente, tres años más viejo, o sin él. */
function relaxed(c: CarQuestionCriteria): Array<{ key: RelaxKey; to: number | null; criteria: CarQuestionCriteria }> {
  const out: Array<{ key: RelaxKey; to: number | null; criteria: CarQuestionCriteria }> = [];
  const push = (key: RelaxKey, to: number | null): void => {
    out.push({ key, to, criteria: { ...c, [key]: to } });
  };
  const nextPrice = c.priceMax === null ? undefined : PRICE_STEPS.find((step) => step > c.priceMax!);
  if (nextPrice) push("priceMax", nextPrice);
  if (c.yearMin !== null) push("yearMin", c.yearMin - RELAX_YEARS);
  const nextKm = c.kmMax === null ? undefined : KM_STEPS.find((step) => step > c.kmMax!);
  if (nextKm) push("kmMax", nextKm);
  if (c.transmission !== null) push("transmission", null);
  if (c.fuel !== null) push("fuel", null);
  if (c.body !== null) push("body", null);
  return out;
}

export function analyzeSearch(catalog: readonly CatalogRow[], c: CarQuestionCriteria): QuestionSummary {
  const rows = catalog.filter((row) => matches(row, c));
  // Con un solo requisito, sacarlo es el directorio entero: no le dice nada a nadie.
  const single = Object.values(c).filter((value) => value !== null).length < 2;
  const relaxations = (single ? [] : relaxed(c))
    .map(({ key, to, criteria }) => ({ key, to, total: catalog.filter((row) => matches(row, criteria)).length }))
    .filter((option) => option.total > rows.length)
    .sort((a, b) => b.total - a.total);
  return {
    total: rows.length,
    dealers: rows.filter((row) => row.sellerType === "dealer").length,
    privates: rows.filter((row) => row.sellerType === "private").length,
    medianUsd: median(rows.map((row) => row.priceUsd)),
    models: c.model === null ? modelRows(rows) : [],
    years: c.model === null ? [] : yearRows(rows),
    sellers: sellerRows(rows),
    relaxations,
  };
}

export const searchIndexable = (c: CarQuestionCriteria, summary: QuestionSummary): boolean =>
  summary.total >= INDEX_MIN_ADVERTS &&
  (c.model === null ? summary.models.length >= INDEX_MIN_MODELS : summary.years.length >= INDEX_MIN_MODELS);
