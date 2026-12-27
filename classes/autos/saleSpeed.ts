// Velocidad de venta estimada de cada aviso del directorio de autos usados.
//
// Lo que la base puede medir NO es cuántos días tarda un auto en venderse: Mercado Libre vence los
// avisos a los 30 días, así que casi la mitad de sus retiros caen ese día (medido el 12/12/2026:
// 12.953 de 28.440 entre los días 27 y 33), y un tercio de ésos reaparece publicado por el mismo
// vendedor la semana siguiente. La mediana de vida de un aviso es la fecha de vencimiento.
//
// Lo que sí distingue a un auto de otro es irse ANTES de vencer: retirado en menos de 4 semanas y sin
// volver a publicarse. Eso depende del modelo (de 14 % a 54 % entre modelos, y la tasa de cada uno
// se repite de un mes al otro), de cuánto pide contra los iguales (37 % si pide 15 % menos que la
// mediana de su modelo y año, 22 % si pide 15 % más) y de quién lo vende. Medido fuera de muestra
// (entrenado hasta el 19/10/2026, medido después): AUC 0,64 y calibrado por deciles. Diseño y cifras:
// docs/superpowers/specs/2026-12-12-autos-velocidad-de-venta-design.md.

import type { PublicCarSaleSpeed } from "./publicTypes";
import type { CarSellerType } from "./types";

const DAY = 86_400_000;

export const SALE_SPEED_POLICY = {
  /** Un aviso cuenta recién cuando lo vimos estos días enteros (el vencimiento de ML más margen). */
  observeDays: 35,
  /** "Se fue antes de vencer": retirado en menos de estos días. */
  earlyDays: 27,
  /** Lo que ya estaba publicado cuando empezó la serie lleva una vida previa que no conocemos. */
  censorDays: 2,
  /** Un auto que el mismo vendedor vuelve a publicar dentro de estos días no se fue: se republicó. */
  relistDays: 7,
  /** Peso, en avisos, de la tasa de la marca (o del mercado) sobre la del modelo. */
  prior: 40,
  /** Un tramo de precio o un tipo de vendedor con menos avisos no mueve la estimación. */
  minShiftAdverts: 200,
  /** Avisos observados para que el modelo (o la marca) sea la base de la estimación. */
  minBasisAdverts: 30,
  /** Avisos del mismo modelo y año para tener una mediana contra la cual ubicar el precio. */
  minCohort: 6,
  fastShare: 0.34,
  slowShare: 0.22,
} as const;

export interface SaleSpeedObservation {
  firstSeen: string;
  retiredAt: string | null;
  sellerId: string | null;
  sellerType: CarSellerType | null;
  marketSlug: string;
  brandSlug: string;
  year: number;
  km: number | null;
  priceUsd: number;
}

export interface SaleSpeedSubject {
  marketSlug: string;
  brandSlug: string;
  year: number;
  priceUsd: number;
  sellerType: CarSellerType | null;
  currencyInferred?: boolean;
}

type PriceBand = "far-below" | "below" | "even" | "above" | "far-above";

interface Tally {
  adverts: number;
  early: number;
}

export interface SaleSpeedModel {
  /** Proporción del mercado observado que se fue antes de vencer. */
  base: number;
  observed: number;
  early: number;
  brands: Map<string, Tally>;
  models: Map<string, Tally>;
  /** Log-odds de cada tramo de precio menos el del tramo parejo; cero si el tramo es chico. */
  priceShift: Record<PriceBand, number>;
  sellerShift: Record<CarSellerType, number>;
  /** Mediana de precio de cada modelo y año (`marketSlug|año`), de todos los avisos de la ventana. */
  medians: Map<string, number>;
}

const logit = (p: number): number => Math.log(p / (1 - p));
const sigmoid = (x: number): number => 1 / (1 + Math.exp(-x));
const cohortKey = (car: { marketSlug: string; year: number }): string => `${car.marketSlug}|${car.year}`;

function priceBand(gap: number): PriceBand {
  if (gap < -0.15) return "far-below";
  if (gap < -0.05) return "below";
  if (gap < 0.05) return "even";
  if (gap < 0.15) return "above";
  return "far-above";
}

function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

/** Si `other`, del mismo vendedor, modelo y año, es el mismo auto vuelto a publicar mientras `row` se iba. */
export function isRelisting(
  row: { firstSeen: string; km: number | null },
  other: { firstSeen: string; km: number | null },
  retired: number,
): boolean {
  const seenAt = Date.parse(other.firstSeen);
  if (seenAt < Date.parse(row.firstSeen) + DAY || seenAt > retired + SALE_SPEED_POLICY.relistDays * DAY) return false;
  if (row.km === null || other.km === null) return true;
  return Math.abs(other.km - row.km) <= Math.max(2000, row.km * 0.05);
}

/**
 * Los avisos que se pueden juzgar y si se fueron antes de vencer. Se juzgan sólo los que vimos
 * aparecer (no los que ya estaban cuando empezó la serie) y que llevan `observeDays` a la vista.
 */
export function earlyExits(
  rows: readonly SaleSpeedObservation[],
  now: Date,
): Array<{ observation: SaleSpeedObservation; early: boolean }> {
  const seen = rows.map(row => Date.parse(row.firstSeen)).filter(Number.isFinite);
  if (!seen.length) return [];
  const censorCutoff = Math.min(...seen) + SALE_SPEED_POLICY.censorDays * DAY;
  const observeCutoff = now.getTime() - SALE_SPEED_POLICY.observeDays * DAY;
  const bySeller = new Map<string, SaleSpeedObservation[]>();
  for (const row of rows) {
    if (!row.sellerId) continue;
    const key = `${row.sellerId}|${cohortKey(row)}`;
    bySeller.set(key, [...(bySeller.get(key) ?? []), row]);
  }
  const relisted = (row: SaleSpeedObservation, retired: number): boolean =>
    !!row.sellerId && (bySeller.get(`${row.sellerId}|${cohortKey(row)}`) ?? []).some(other => other !== row && isRelisting(row, other, retired));
  const out: Array<{ observation: SaleSpeedObservation; early: boolean }> = [];
  for (const row of rows) {
    const first = Date.parse(row.firstSeen);
    if (!Number.isFinite(first) || first < censorCutoff || first > observeCutoff) continue;
    const retired = row.retiredAt ? Date.parse(row.retiredAt) : Number.NaN;
    const early =
      Number.isFinite(retired) && (retired - first) / DAY < SALE_SPEED_POLICY.earlyDays && !relisted(row, retired);
    out.push({ observation: row, early });
  }
  return out;
}

function tallyBy(rows: Array<{ observation: SaleSpeedObservation; early: boolean }>, keyOf: (row: SaleSpeedObservation) => string | null): Map<string, Tally> {
  const out = new Map<string, Tally>();
  for (const row of rows) {
    const key = keyOf(row.observation);
    if (key === null) continue;
    const tally = out.get(key) ?? { adverts: 0, early: 0 };
    tally.adverts++;
    if (row.early) tally.early++;
    out.set(key, tally);
  }
  return out;
}

function shiftOf(tally: Tally | undefined, reference: number): number {
  if (!tally || tally.adverts < SALE_SPEED_POLICY.minShiftAdverts || reference <= 0 || reference >= 1) return 0;
  const rate = tally.early / tally.adverts;
  if (rate <= 0 || rate >= 1) return 0;
  return logit(rate) - logit(reference);
}

export function fitSaleSpeed(rows: readonly SaleSpeedObservation[], now: Date): SaleSpeedModel {
  const cohorts = new Map<string, number[]>();
  for (const row of rows) {
    if (!(row.priceUsd > 0)) continue;
    const key = cohortKey(row);
    cohorts.set(key, [...(cohorts.get(key) ?? []), row.priceUsd]);
  }
  const medians = new Map<string, number>();
  for (const [key, prices] of cohorts) if (prices.length >= SALE_SPEED_POLICY.minCohort) medians.set(key, medianOf(prices));

  const judged = earlyExits(rows, now);
  const early = judged.filter(row => row.early).length;
  const base = judged.length ? early / judged.length : 0;
  const bandOf = (row: SaleSpeedObservation): PriceBand | null => {
    const median = medians.get(cohortKey(row));
    return median ? priceBand(row.priceUsd / median - 1) : null;
  };
  const bands = tallyBy(judged, bandOf);
  const even = bands.get("even");
  const evenRate = even && even.adverts ? even.early / even.adverts : base;
  const sellers = tallyBy(judged, row => row.sellerType);
  return {
    base,
    observed: judged.length,
    early,
    brands: tallyBy(judged, row => row.brandSlug),
    models: tallyBy(judged, row => row.marketSlug),
    priceShift: {
      "far-below": shiftOf(bands.get("far-below"), evenRate),
      below: shiftOf(bands.get("below"), evenRate),
      even: 0,
      above: shiftOf(bands.get("above"), evenRate),
      "far-above": shiftOf(bands.get("far-above"), evenRate),
    },
    sellerShift: {
      private: shiftOf(sellers.get("private"), base),
      dealer: shiftOf(sellers.get("dealer"), base),
    },
    medians,
  };
}

const shrink = (tally: Tally | undefined, prior: number): number =>
  tally ? (tally.early + SALE_SPEED_POLICY.prior * prior) / (tally.adverts + SALE_SPEED_POLICY.prior) : prior;

/** El tramo de una parte de avisos que se van antes de vencer. */
export const saleTierOf = (share: number): PublicCarSaleSpeed["tier"] =>
  share >= SALE_SPEED_POLICY.fastShare ? "fast" : share < SALE_SPEED_POLICY.slowShare ? "slow" : "normal";

export function saleSpeedOf(model: SaleSpeedModel, car: SaleSpeedSubject): PublicCarSaleSpeed | null {
  if (car.currencyInferred || !(model.base > 0 && model.base < 1)) return null;
  const brand = model.brands.get(car.brandSlug);
  const own = model.models.get(car.marketSlug);
  const basis =
    own && own.adverts >= SALE_SPEED_POLICY.minBasisAdverts
      ? "model"
      : brand && brand.adverts >= SALE_SPEED_POLICY.minBasisAdverts
        ? "brand"
        : null;
  // Sin modelo ni marca medidos la cifra sería el promedio del mercado: no dice nada de ESTE auto.
  if (!basis) return null;
  const brandRate = shrink(brand, model.base);
  const modelRate = shrink(own, brandRate);
  const median = model.medians.get(cohortKey(car));
  const band = median && car.priceUsd > 0 ? priceBand(car.priceUsd / median - 1) : "even";
  const seller = car.sellerType ? model.sellerShift[car.sellerType] : 0;
  const raw = sigmoid(logit(modelRate) + model.priceShift[band] + seller);
  const share = Math.min(0.99, Math.max(0.01, Math.round(raw * 100) / 100));
  return { tier: saleTierOf(share), share, basis, adverts: basis === "model" ? own!.adverts : brand!.adverts };
}
