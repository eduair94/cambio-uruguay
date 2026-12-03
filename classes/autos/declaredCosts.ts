// Lo que los avisos dicen que cuesta tener el auto: la patente y el seguro voluntario.
//
// PATENTE. El valor de aforo se consulta por matrícula y no hay tabla pública por modelo, pero las
// automotoras lo escriben en la descripción: «Patente Anual Contado es de $ 22.430 o 6 Cuotas de
// $ 4.200». Las dos cifras son la misma patente con sus bonificaciones (art. 31 del texto ordenado:
// 20 % al contado, 10 % cada cuota en fecha), así que se comprueban entre sí: contado / 0,8 tiene que
// dar lo mismo que cuota × 6 / 0,9. Un aviso con una sola cifra no se usa: no dice si ya trae el
// descuento, y las dos lecturas difieren 20 %.
//
// Medido el 2026-12-02: 3.030 avisos cierran (2.200 sin repetir vendedor, modelo, año y monto).
//
// SEGURO. Muy pocos avisos lo dicen y casi nunca con qué cobertura. Sirve para un rango por precio
// del auto, nunca para una cifra por modelo (`insuranceBands`).
import { quantile } from "./stats";
import type { CarFuel } from "./types";
import type { PublicCarCostBase, PublicCarInsuranceBand, PublicCarPatente, PublicCarPatenteYear } from "./publicTypes";

/** Espejo de `PATENTE_2026` (app/utils/carAdvisorFigures.ts); lo vigila app/tests/unit/carOwnershipParity.test.ts. */
export const PATENTE_RULES = {
  usedRate: 0.045,
  electricUsedRate: 0.0225,
  ivaRate: 0.22,
  floorUyu: 8_770.1,
  usdUyu: 41.826,
  payYearBonus: 0.2,
  onTimeBonus: 0.1,
  bands: [
    { to: 1975, amount: 0 },
    { to: 1980, amount: 2_923.37 },
    { to: 1985, amount: 4_385.05 },
    { to: 1991, amount: 8_770.1 },
  ],
} as const;

/** Cuánto más declaran los avisos que la fórmula sobre el precio pedido, hasta que una corrida lo mida. */
export const PATENTE_DEFAULT_FACTOR = 1.14;
/** Un aviso deja de contar a los 400 días de leído: pasó un ejercicio entero. */
export const COST_CLAIM_MAX_AGE_DAYS = 400;

const CLOSE_TOLERANCE = 0.03;
const MIN_PATENTE = 2_900;
const MAX_PATENTE = 1_500_000;
const MIN_INSURANCE = 8_000;
const MAX_INSURANCE = 200_000;
const AMOUNT = "(\\d{1,3}(?:[.,]\\d{3})+|\\d{4,6})(?![\\d.,]*\\d)";
// Entre «patente» y su monto no puede haber otro signo de pesos, y la cuota tiene que venir pegada al
// monto: una cuota de financiación tres renglones más abajo no es la de la patente.
const PATENTE = new RegExp(`patente[^$]{0,60}\\$ ?${AMOUNT}[^$]{0,40}?cuotas?[^$\\d]{0,16}\\$? ?${AMOUNT}`, "gi");
const INSURANCE_PAIR = new RegExp(`seguro[^$\\d]{0,22}terceros[ :$]{0,6}${AMOUNT}[^\\d]{0,6}todo riesgo[ :$]{0,6}${AMOUNT}`, "i");
const INSURANCE = new RegExp(`seguro(?: (?:total|todo riesgo))?(?: anual)?(?: aprox(?:imado)?\\.?)?[ :$]{1,6}${AMOUNT}(?! ?(?:km|u\\$s?|usd))`, "i");

const amountOf = (text: string): number => Number(text.replace(/[.,]/g, ""));
const flatten = (text: string): string => text.replace(/\s+/g, " ");

/** La patente anual antes de bonificaciones, o null si el aviso no da dos cifras que cierren. */
export function readDeclaredPatente(text: string): number | null {
  if (!/patente/i.test(text)) return null;
  for (const match of flatten(text).matchAll(PATENTE)) {
    const upfront = amountOf(match[1]!) / (1 - PATENTE_RULES.payYearBonus);
    const instalments = (amountOf(match[2]!) * 6) / (1 - PATENTE_RULES.onTimeBonus);
    if (Math.abs(instalments / upfront - 1) > CLOSE_TOLERANCE) continue;
    if (upfront < MIN_PATENTE || upfront > MAX_PATENTE) continue;
    return Math.round(upfront);
  }
  return null;
}

export interface DeclaredInsurance {
  terceros: number | null;
  /** Todo riesgo, o la única cifra que da el aviso sin decir qué cobertura es. */
  total: number | null;
}

const insuranceAmount = (text: string): number | null => {
  const value = amountOf(text);
  return value >= MIN_INSURANCE && value <= MAX_INSURANCE ? value : null;
};

export function readDeclaredInsurance(text: string): DeclaredInsurance | null {
  if (!/seguro/i.test(text)) return null;
  const flat = flatten(text);
  const pair = INSURANCE_PAIR.exec(flat);
  if (pair) {
    const [terceros, total] = [insuranceAmount(pair[1]!), insuranceAmount(pair[2]!)];
    if (terceros !== null && total !== null && total > terceros) return { terceros, total };
  }
  const single = INSURANCE.exec(flat);
  const total = single ? insuranceAmount(single[1]!) : null;
  return total === null ? null : { terceros: null, total };
}

/** Una fila por aviso en `carcostclaims` (privada): sobrevive al aviso, que se vende y se retira. */
export interface CarCostClaim {
  key: string;
  marketSlug: string;
  year: number;
  electric: boolean;
  /** Para no contar dos veces la misma plantilla de una automotora. */
  seller: string;
  priceUsd: number;
  readAt: string;
  patenteUyu: number | null;
  insurance: DeclaredInsurance | null;
}

export function costClaimOf(
  listing: { key: string; marketSlug: string; year: number; fuel: CarFuel | null; sellerId: string | null; priceUsd: number },
  description: string | null | undefined,
  readAt: string | null | undefined,
): CarCostClaim | null {
  if (!description || !readAt) return null;
  const patenteUyu = readDeclaredPatente(description);
  const insurance = readDeclaredInsurance(description);
  if (patenteUyu === null && !insurance) return null;
  return {
    key: listing.key,
    marketSlug: listing.marketSlug,
    year: listing.year,
    electric: listing.fuel === "electrico",
    seller: listing.sellerId ?? listing.key,
    priceUsd: listing.priceUsd,
    readAt,
    patenteUyu,
    insurance,
  };
}

/** La fórmula del SUCIVE sobre un valor en dólares; `factor` sólo sobre la alícuota, nunca sobre el piso. */
export function patenteFormulaUyu(priceUsd: number, electric: boolean, year: number, factor = 1): number {
  const band = PATENTE_RULES.bands.find(item => year <= item.to);
  if (band) return band.amount;
  const value = Math.max(0, priceUsd) * PATENTE_RULES.usdUyu;
  const tax = electric ? (value / (1 + PATENTE_RULES.ivaRate)) * PATENTE_RULES.electricUsedRate : value * PATENTE_RULES.usedRate;
  return Math.max(PATENTE_RULES.floorUyu, tax * factor);
}

interface UsableClaim extends CarCostClaim {
  patenteUyu: number;
  /** Lo declarado sobre la fórmula aplicada a su propio precio pedido. */
  ratio: number;
}

const lastBand = PATENTE_RULES.bands[PATENTE_RULES.bands.length - 1]!.to;
// Fuera de esto lo que está mal es el precio (una entrega) o la cifra, y no se promedia.
const RATIO_RANGE = [0.5, 2.2] as const;
/** Avisos que necesita cada escalón, los mismos con que se midió el error. */
export const PATENTE_MIN = { modelYear: 2, model: 3, modelSpan: 3 } as const;

const dedupe = <T>(items: readonly T[], keyOf: (item: T) => string): T[] => [...new Map(items.map(item => [keyOf(item), item])).values()];
const push = <T>(map: Map<string, T[]>, key: string, item: T): void => {
  const group = map.get(key);
  if (group) group.push(item);
  else map.set(key, [item]);
};
const median = (values: readonly number[]): number => quantile(values, 0.5);
const sellersOf = (claims: readonly CarCostClaim[]): number => new Set(claims.map(claim => claim.seller)).size;

export interface PatenteSubject {
  key?: string;
  marketSlug: string;
  year: number;
  electric: boolean;
  priceUsd: number;
}

export interface PatenteIndex {
  factor: number;
  adverts: number;
  sellers: number;
  /** La patente de un auto con la escalera aviso → modelo y año → modelo → general. */
  lookup(subject: PatenteSubject): PublicCarPatente;
  yearsOf(marketSlug: string): PublicCarPatenteYear[];
}

/**
 * Error mediano de cada escalón dejando uno afuera (2026-12-02, 2.154 avisos): modelo y año 4,6 %,
 * modelo a tres años 8,8 %, general 11,7 %. La fórmula sola, en esos mismos avisos, 12,4 / 13,8 / 15,4 %.
 */
export function buildPatenteIndex(claims: readonly CarCostClaim[]): PatenteIndex {
  const own = new Map<string, number>();
  const usable: UsableClaim[] = [];
  for (const claim of claims) {
    if (claim.patenteUyu === null || claim.year <= lastBand) continue;
    const ratio = claim.patenteUyu / patenteFormulaUyu(claim.priceUsd, claim.electric, claim.year);
    if (!(ratio >= RATIO_RANGE[0] && ratio <= RATIO_RANGE[1])) continue;
    own.set(claim.key, claim.patenteUyu);
    usable.push({ ...claim, patenteUyu: claim.patenteUyu, ratio });
  }
  const unique = dedupe(usable, claim => [claim.seller, claim.marketSlug, claim.year, claim.electric, claim.patenteUyu].join("|"));
  const byYear = new Map<string, UsableClaim[]>();
  const byModel = new Map<string, UsableClaim[]>();
  const modelKey = (subject: Pick<PatenteSubject, "marketSlug" | "electric">): string => `${subject.marketSlug}|${subject.electric ? "ev" : ""}`;
  for (const claim of unique) {
    push(byYear, `${modelKey(claim)}|${claim.year}`, claim);
    push(byModel, modelKey(claim), claim);
  }
  const factor = unique.length >= 100 ? Math.round(median(unique.map(claim => claim.ratio)) * 1_000) / 1_000 : PATENTE_DEFAULT_FACTOR;

  const lookup = (subject: PatenteSubject): PublicCarPatente => {
    if (subject.year <= lastBand)
      return { annualUyu: Math.round(patenteFormulaUyu(0, subject.electric, subject.year)), basis: "band", adverts: null, sellers: null };
    const declared = subject.key ? own.get(subject.key) : undefined;
    if (declared !== undefined) return { annualUyu: declared, basis: "advert", adverts: null, sellers: null };
    const sameYear = byYear.get(`${modelKey(subject)}|${subject.year}`) ?? [];
    if (sameYear.length >= PATENTE_MIN.modelYear)
      return { annualUyu: Math.round(median(sameYear.map(claim => claim.patenteUyu))), basis: "model_year", adverts: sameYear.length, sellers: sellersOf(sameYear) };
    const near = (byModel.get(modelKey(subject)) ?? []).filter(claim => Math.abs(claim.year - subject.year) <= PATENTE_MIN.modelSpan);
    const estimate = (value: number): number => Math.round(patenteFormulaUyu(subject.priceUsd, subject.electric, subject.year, value));
    if (near.length >= PATENTE_MIN.model)
      return { annualUyu: estimate(median(near.map(claim => claim.ratio))), basis: "model", adverts: near.length, sellers: sellersOf(near) };
    return { annualUyu: estimate(factor), basis: "price", adverts: null, sellers: null };
  };

  return {
    factor,
    adverts: unique.length,
    sellers: sellersOf(unique),
    lookup,
    yearsOf: marketSlug => [false, true]
      .flatMap(electric => [...new Set((byModel.get(modelKey({ marketSlug, electric })) ?? []).map(claim => claim.year))]
        .map(year => ({ year, electric, group: byYear.get(`${modelKey({ marketSlug, electric })}|${year}`) ?? [] })))
      .filter(({ group }) => group.length >= PATENTE_MIN.modelYear)
      .map(({ year, electric, group }) => {
        const values = group.map(claim => claim.patenteUyu);
        return {
          year, electric, medianUyu: Math.round(median(values)), minUyu: Math.min(...values), maxUyu: Math.max(...values),
          adverts: group.length, sellers: sellersOf(group),
        };
      })
      .sort((a, b) => b.year - a.year || Number(a.electric) - Number(b.electric)),
  };
}

/** Cortes de precio del auto en dólares. El seguro casi no crece con el valor, así que no es un porcentaje. */
export const INSURANCE_BAND_EDGES = [9_000, 13_000, 18_000, 25_000, null] as const;
const MIN_BAND_ADVERTS = 15;

function bandOf(values: readonly number[], maxUsd: number | null): PublicCarInsuranceBand {
  return {
    maxUsd,
    p25: Math.round(quantile(values, 0.25)),
    median: Math.round(quantile(values, 0.5)),
    p75: Math.round(quantile(values, 0.75)),
    adverts: values.length,
  };
}

/** Los rangos de seguro que declaran los avisos. Una franja con menos de 15 avisos se une a la siguiente. */
export function insuranceBands(claims: readonly CarCostClaim[]): Pick<PublicCarCostBase, "insuranceTotal" | "insuranceTerceros" | "insuranceAdverts"> {
  const unique = dedupe(
    claims.filter(claim => claim.insurance && claim.priceUsd >= 1_000),
    claim => [claim.seller, claim.marketSlug, claim.year, claim.insurance!.total, claim.insurance!.terceros].join("|"),
  );
  const bands: PublicCarInsuranceBand[] = [];
  let floor = 0;
  for (const edge of INSURANCE_BAND_EDGES) {
    const values = unique
      .filter(claim => claim.insurance!.total !== null && claim.priceUsd >= floor && (edge === null || claim.priceUsd < edge))
      .map(claim => claim.insurance!.total!);
    if (values.length < MIN_BAND_ADVERTS) {
      // La última sin muestra extiende la anterior: mejor una franja ancha que un hueco.
      const previous = bands[bands.length - 1];
      if (edge === null && previous) previous.maxUsd = null;
      continue;
    }
    bands.push(bandOf(values, edge));
    floor = edge ?? floor;
  }
  const terceros = unique.map(claim => claim.insurance!.terceros).filter((value): value is number => value !== null);
  return {
    insuranceTotal: bands,
    insuranceTerceros: terceros.length >= MIN_BAND_ADVERTS ? bandOf(terceros, null) : null,
    insuranceAdverts: unique.length,
  };
}

export function buildCarCostBase(claims: readonly CarCostClaim[], patente: PatenteIndex): PublicCarCostBase {
  return { patenteFactor: patente.factor, patenteAdverts: patente.adverts, patenteSellers: patente.sellers, ...insuranceBands(claims) };
}
