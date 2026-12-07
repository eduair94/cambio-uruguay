// Las medidas exteriores de cada aviso: largo, ancho, alto y distancia entre ejes.
//
// Sólo las fichas de Mercado Libre las traen ("Largo x Altura x Ancho", "Distancia entre ejes"; ver
// ./specs.ts). Facebook y las webs de automotora no tienen ficha, así que un aviso de ahí toma las
// medidas que declaran las fichas de los OTROS avisos de su modelo, igual que la carrocería
// (./bodyType.ts) y el consumo (./fuelEconomy.ts), y la página las imprime con "≈".
//
// Dos reglas que salen de cómo cambian los autos:
//   * El modelo se mira por AÑO, no entero: un Corolla 2008 y uno 2022 son dos autos de distinto
//     largo con el mismo nombre. Primero el mismo año; si no alcanza, los años vecinos (±2).
//   * Y sólo si las fichas COINCIDEN: un grupo donde los largos se dispersan (dos generaciones en la
//     ventana de años, o un hatch y un sedán con el mismo nombre) no publica nada. Mejor sin medidas
//     que con las de otro auto.
//
// Y una tercera desde el 2026-12-03: la ficha de Mercado Libre NO es la última palabra. Es una
// plantilla, y está mal para modelos enteros (Celerio 4,76 m en vez de 3,60; Dzire 3,70 en vez de
// 3,99), así que el consenso la confirma. Donde hay referencia externa de esa generación
// (./catalog/reference.ts) y la ficha se aparta más de 5 %, se publica la referencia y se dice qué
// decía la ficha. La referencia también completa al modelo del que nadie cargó la ficha.
//
// Una ficha por VENDEDOR: una automotora carga la misma ficha en todos sus autos de un modelo, y diez
// copias de un mismo dato siguen siendo un dato.
import { referenceDimensions } from "./catalog/reference";
import { carSpecsOf } from "./specs";
import type { CarListing } from "./types";

export interface CarDimensions {
  lengthMm: number;
  widthMm: number | null;
  heightMm: number;
  wheelbaseMm: number | null;
  /** "advert": la ficha de este aviso. "model_year" / "model": la mediana de las fichas de los demás
   *  vendedores del mismo modelo, del mismo año o de los años vecinos. "reference": la generación del
   *  modelo en Wikipedia. */
  basis: "advert" | "model_year" | "model" | "reference";
  /** Vendedores distintos detrás de una medida deducida; null si es del aviso. */
  sellers: number | null;
  /** El artículo de en.wikipedia del que salió la referencia. */
  article?: string | null;
  /** El largo que dice la ficha del aviso cuando la referencia la contradice. */
  statedLengthMm?: number | null;
}

/** Cuánto puede apartarse una ficha de la referencia de su generación (paragolpes, versiones). */
export const DIMENSIONS_REFERENCE_TOLERANCE = 0.05;
/**
 * Un largo a menos de 5 % también es de otro auto si el ALTO tampoco es el suyo: la ficha del Tiggo 2
 * es la del Tiggo 3 (4.390 x 1.705 mm contra 4.200 x 1.570). Medido sobre 21.113 avisos: 28 Tiggo 2 y
 * un Clase E; sin el alto, 2,5 % es la diferencia entre dos paragolpes.
 */
export const DIMENSIONS_REFERENCE_BOTH = { length: 0.025, height: 0.08 };
/** Al menos tres vendedores con ficha, y al menos ocho de cada diez con largos a 2,5 % entre sí. */
export const DIMENSIONS_MIN_SELLERS = 3;
export const DIMENSIONS_MIN_SHARE = 0.8;
export const DIMENSIONS_TOLERANCE = 0.025;
/** Años vecinos que valen cuando el mismo año no alcanza. */
export const DIMENSIONS_YEAR_WINDOW = 2;

/**
 * Una ficha a más de 18 % del largo mediano de su modelo es la plantilla de OTRO auto: 175 Celerio
 * cargan la del Grand Vitara (4,76 m contra 3,60). Ninguna generación cambia tanto; una pick-up de
 * cabina simple contra la doble llega a 17 %.
 */
export const DIMENSIONS_MAX_MODEL_GAP = 0.18;

type Measures = Pick<CarDimensions, "lengthMm" | "widthMm" | "heightMm" | "wheelbaseMm">;

/** Lo que declara la ficha propia del aviso; null si le falta el largo o el alto. */
export function statedDimensions(listing: Pick<CarListing, "detail">): Measures | null {
  const specs = carSpecsOf(listing.detail);
  if (!specs?.lengthMm || !specs.heightMm) return null;
  return { lengthMm: specs.lengthMm, widthMm: specs.widthMm, heightMm: specs.heightMm, wheelbaseMm: specs.wheelbaseMm };
}

const median = (values: readonly number[]): number => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle]! : (sorted[middle - 1]! + sorted[middle]!) / 2;
};
const medianOrNull = (values: ReadonlyArray<number | null>): number | null => {
  const present = values.filter((value): value is number => value !== null);
  return present.length ? Math.round(median(present)) : null;
};

/** Las fichas propias, sin las que son la plantilla de otro modelo (con cinco vendedores que lo muestren). */
function plausibleSheets(listings: readonly CarListing[]): Array<Measures | null> {
  const stated = listings.map(statedDimensions);
  const lengths = new Map<string, Map<string, number[]>>();
  listings.forEach((listing, index) => {
    const sheet = stated[index];
    if (!sheet) return;
    const bySeller = lengths.get(listing.marketSlug) ?? new Map<string, number[]>();
    const seller = listing.sellerId ?? listing.key;
    bySeller.set(seller, [...(bySeller.get(seller) ?? []), sheet.lengthMm]);
    lengths.set(listing.marketSlug, bySeller);
  });
  const typical = new Map([...lengths].filter(([, bySeller]) => bySeller.size >= 5).map(([slug, bySeller]) => [slug, median([...bySeller.values()].map(median))]));
  return stated.map((sheet, index) => {
    const length = typical.get(listings[index]!.marketSlug);
    return sheet && length && Math.abs(sheet.lengthMm - length) > length * DIMENSIONS_MAX_MODEL_GAP ? null : sheet;
  });
}

/** La mediana de las fichas de un grupo de vendedores, o null si son pocas o no coinciden. */
export function consensusDimensions(bySeller: ReadonlyArray<readonly Measures[]>): Measures | null {
  if (bySeller.length < DIMENSIONS_MIN_SELLERS) return null;
  // Cada vendedor aporta UNA ficha: la de largo mediano entre las suyas.
  const one = bySeller.map(sheets => {
    const sorted = [...sheets].sort((a, b) => a.lengthMm - b.lengthMm);
    return sorted[Math.floor((sorted.length - 1) / 2)]!;
  });
  // El centro es la ficha con más vecinas a menos de la tolerancia, no la mediana: con dos
  // generaciones mitad y mitad la mediana cae en el medio y "coincidiría" con las dos.
  const near = (center: number) => one.filter(sheet => Math.abs(sheet.lengthMm - center) <= center * DIMENSIONS_TOLERANCE);
  const agreeing = one.map(sheet => near(sheet.lengthMm)).sort((a, b) => b.length - a.length)[0]!;
  if (agreeing.length / one.length < DIMENSIONS_MIN_SHARE) return null;
  const length = median(agreeing.map(sheet => sheet.lengthMm));
  return {
    lengthMm: Math.round(length),
    widthMm: medianOrNull(agreeing.map(sheet => sheet.widthMm)),
    heightMm: Math.round(median(agreeing.map(sheet => sheet.heightMm))),
    wheelbaseMm: medianOrNull(agreeing.map(sheet => sheet.wheelbaseMm)),
  };
}

/**
 * Le pone medidas a cada aviso: las de su ficha, o el consenso de las fichas de su modelo y
 * carrocería (mismo año, si no ±2). Corre después de `attachBodyType`, para no mezclar el Onix
 * hatch con el sedán cuando comparten nombre.
 */
export function attachDimensions<T extends CarListing>(listings: readonly T[]): Array<T & { dimensions: CarDimensions | null }> {
  const stated = plausibleSheets(listings);
  const modelKey = (listing: CarListing): string => `${listing.marketSlug}|${listing.body?.type ?? ""}`;
  // modelo|carrocería → año → vendedor → fichas
  const groups = new Map<string, Map<number, Map<string, Measures[]>>>();
  listings.forEach((listing, index) => {
    const sheet = stated[index];
    if (!sheet) return;
    const byYear = groups.get(modelKey(listing)) ?? new Map<number, Map<string, Measures[]>>();
    const bySeller = byYear.get(listing.year) ?? new Map<string, Measures[]>();
    const seller = listing.sellerId ?? listing.key;
    bySeller.set(seller, [...(bySeller.get(seller) ?? []), sheet]);
    byYear.set(listing.year, bySeller);
    groups.set(modelKey(listing), byYear);
  });

  const cache = new Map<string, { measures: Measures; basis: "model_year" | "model"; sellers: number } | null>();
  const inferred = (listing: CarListing) => {
    const cacheKey = `${modelKey(listing)}|${listing.year}`;
    if (cache.has(cacheKey)) return cache.get(cacheKey)!;
    const byYear = groups.get(modelKey(listing));
    let result: { measures: Measures; basis: "model_year" | "model"; sellers: number } | null = null;
    if (byYear) {
      const sameYear = byYear.get(listing.year);
      const exact = sameYear ? consensusDimensions([...sameYear.values()]) : null;
      if (exact && sameYear) result = { measures: exact, basis: "model_year", sellers: sameYear.size };
      else {
        // Los años vecinos, un vendedor una sola vez aunque haya publicado en varios de esos años.
        const window = new Map<string, Measures[]>();
        for (const [year, bySeller] of byYear) {
          if (Math.abs(year - listing.year) > DIMENSIONS_YEAR_WINDOW) continue;
          for (const [seller, sheets] of bySeller) window.set(seller, [...(window.get(seller) ?? []), ...sheets]);
        }
        const near = consensusDimensions([...window.values()]);
        if (near) result = { measures: near, basis: "model", sellers: window.size };
      }
    }
    cache.set(cacheKey, result);
    return result;
  };

  return listings.map((listing, index) => {
    const own = stated[index];
    const reference = referenceDimensions(listing.marketSlug, listing.year, listing.body?.type, listing.doors);
    const measured = own ?? inferred(listing)?.measures;
    const offReference = (sheet: Measures): boolean => {
      const length = Math.abs(sheet.lengthMm / reference!.lengthMm - 1);
      const height = Math.abs(sheet.heightMm / reference!.heightMm - 1);
      return length > DIMENSIONS_REFERENCE_TOLERANCE || (length > DIMENSIONS_REFERENCE_BOTH.length && height > DIMENSIONS_REFERENCE_BOTH.height);
    };
    if (reference && (!measured || offReference(measured))) {
      const sheet = statedDimensions(listing);
      const statedLengthMm = sheet && offReference(sheet) ? sheet.lengthMm : null;
      return { ...listing, dimensions: { ...reference, basis: "reference" as const, sellers: null, statedLengthMm } };
    }
    if (own) return { ...listing, dimensions: { ...own, basis: "advert" as const, sellers: null } };
    const pick = inferred(listing);
    return { ...listing, dimensions: pick ? { ...pick.measures, basis: pick.basis, sellers: pick.sellers } : null };
  });
}
