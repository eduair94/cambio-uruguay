// Lo que hoy se ofrece de un modelo, en las cifras que muestra su página y la portada de modelos
// (/autos-usados-uruguay/precios): cuántos avisos, desde cuánto, el precio del medio, qué años hay, qué
// aviso es el más barato, el de menos kilómetros y el más nuevo, y las versiones que se nombran.
//
// «El más barato» es un titular: sale del mismo filtro que «el mercado» del sitio (sin moneda deducida,
// sin marcas ni riesgos declarados) y además su precio tiene que ser creíble al lado de los de su edad.
// Una Hilux 2012 a US$ 5.300 entre otras a 20.000 pasa los controles de precio del catálogo y acá no: por
// debajo del 60 % de sus pares suele ser una entrega o un dígito de menos (Kwid 2022 a US$ 5.000, 26/12/2026).
import { risksOf } from "./riskAnalyze";
import { quantile } from "./stats";
import type { PublicCarModelOffer, PublicCarModelTrim } from "./publicTypes";
import type { CarListing } from "./types";

/** Menos avisos limpios que esto no sostienen un «desde». */
const MIN_CLEAN = 3;
/** Otros avisos de la misma edad (un año más o menos) que hacen falta para dudar de un precio. */
const MIN_PEERS = 4;
const CREDIBLE: readonly [number, number] = [0.6, 2.5];
const MIN_USD = 1_000;
const MIN_TRIM = 2;
const MAX_TRIMS = 8;
const BODY_SHARE = 0.6;

/** Lo que el título confiesa aunque el análisis de riesgo no lo marque; «sin deuda» no cuenta. */
const TITLE_RISK =
  /\b(?:deudas?|chocad[oa]s?|choque|para repuestos?|recuperad[oa]|sin papeles|a reparar|motor fundido|no arranca|embargad[oa]|siniestrad[oa])\b/i;
const TITLE_RISK_DENIED = /\b(?:sin|no tiene|libre de|cero|nunca)\s+(?:deudas?|chocad[oa]s?|choques?|siniestros?)\b/gi;

const isClean = (listing: CarListing): boolean =>
  !listing.currencyInferred && !listing.flags.length && listing.priceUsd >= MIN_USD &&
  !TITLE_RISK.test(listing.title.replace(TITLE_RISK_DENIED, " ")) && !risksOf(listing).length;

/** Los avisos cuyo precio no desmienten los de su misma edad. */
function credible(clean: readonly CarListing[]): CarListing[] {
  const medians = new Map<number, number | null>();
  const medianAround = (year: number): number | null => {
    if (!medians.has(year)) {
      const prices = clean.filter(listing => Math.abs(listing.year - year) <= 1).map(listing => listing.priceUsd);
      medians.set(year, prices.length > MIN_PEERS ? quantile(prices, 0.5) : null);
    }
    return medians.get(year)!;
  };
  return clean.filter(({ year, priceUsd }) => {
    const median = medianAround(year);
    return median === null || (priceUsd >= CREDIBLE[0] * median && priceUsd <= CREDIBLE[1] * median);
  });
}

/** Kilómetros en los que se puede creer: un 2009 con 9.000 km es un cero de menos, no un hallazgo. */
function credibleKm(listing: CarListing, nowYear: number): number | null {
  if (listing.kmQuality !== "ok" || listing.km === null || listing.km > 600_000) return null;
  const age = nowYear - listing.year;
  return age >= 3 && listing.km < 1_000 * age ? null : listing.km;
}

const plain = (value: string): string => value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const words = (value: string): string => ` ${plain(value).replace(/[^a-z0-9]+/g, " ").trim()} `;

/**
 * Las versiones con dos avisos o más. Un aviso cuenta si el lector le asignó esa versión o si su título
 * la dice entera. `searchable`: buscar esa palabra en el directorio devuelve exactamente estos avisos
 * («Gl» también trae los Gli), así que la página sólo enlaza las que cierran.
 */
function trimsOf(group: readonly CarListing[], priced: ReadonlySet<CarListing>): PublicCarModelTrim[] {
  const labels = new Map<string, string>();
  for (const { trimLabel } of group) {
    const key = trimLabel ? words(trimLabel).trim() : "";
    if (/^[a-z][a-z0-9 ]+$/.test(key) && !labels.has(key)) labels.set(key, trimLabel!);
  }
  const trims: PublicCarModelTrim[] = [];
  for (const [key, name] of labels) {
    const rows = group.filter(listing => words(listing.title).includes(` ${key} `) || words(listing.trimLabel ?? "").trim() === key);
    if (rows.length < MIN_TRIM) continue;
    const prices = rows.filter(listing => priced.has(listing)).map(listing => listing.priceUsd);
    const years = rows.map(listing => listing.year);
    trims.push({
      name, n: rows.length, fromUsd: prices.length ? Math.round(Math.min(...prices)) : null,
      yearFrom: Math.min(...years), yearTo: Math.max(...years),
      searchable: rows.every(listing => plain(listing.title).includes(key)) &&
        group.filter(listing => plain(listing.title).includes(key)).length === rows.length,
    });
  }
  return trims.sort((a, b) => b.n - a.n || a.name.localeCompare(b.name)).slice(0, MAX_TRIMS);
}

function bodyOf(group: readonly CarListing[]): PublicCarModelOffer["body"] {
  const counts = new Map<NonNullable<PublicCarModelOffer["body"]>, number>();
  for (const { body } of group) if (body) counts.set(body.type, (counts.get(body.type) ?? 0) + 1);
  const [top] = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  return top && top[1] >= BODY_SHARE * [...counts.values()].reduce((sum, n) => sum + n, 0) ? top[0] : null;
}

/** `group`: los avisos vigentes de UN modelo. Null si no hay con qué decir un «desde». */
export function buildModelOffer(group: readonly CarListing[], now: Date): PublicCarModelOffer | null {
  const priced = credible(group.filter(isClean));
  if (priced.length < MIN_CLEAN) return null;
  const nowYear = now.getUTCFullYear();
  const byPrice = [...priced].sort((a, b) => a.priceUsd - b.priceUsd || b.year - a.year || a.key.localeCompare(b.key));
  const byKm = byPrice
    .map(listing => ({ listing, km: credibleKm(listing, nowYear) }))
    .filter((row): row is { listing: CarListing; km: number } => row.km !== null)
    .sort((a, b) => a.km - b.km);
  const prices = byPrice.map(listing => listing.priceUsd);
  const years = group.map(listing => listing.year);
  return {
    n: priced.length,
    fromUsd: Math.round(prices[0]!),
    medianUsd: Math.round(quantile(prices, 0.5)),
    toUsd: Math.round(prices.at(-1)!),
    yearFrom: Math.min(...years),
    yearTo: Math.max(...years),
    body: bodyOf(group),
    cheapestKey: byPrice[0]!.key,
    lowestKmKey: byKm[0]?.listing.key ?? null,
    newestKey: [...byPrice].sort((a, b) => b.year - a.year)[0]!.key,
    trims: trimsOf(group, new Set(priced)),
  };
}
