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
  /** Terceros, con o sin hurto e incendio (el «triple»): los avisos declaran lo mismo por los dos. */
  terceros: number | null;
  /** Todo riesgo, o la única cifra que da el aviso sin decir qué cobertura es. */
  total: number | null;
}

/**
 * Sube cuando cambia cómo se lee el seguro: una fila de `carcostclaims` leída con otra versión no entra en
 * los rangos, y la corrida vuelve a leer los avisos retirados (sync_autos.ts).
 */
export const INSURANCE_READER_VERSION = 2;

const insuranceAmount = (text: string): number | null => {
  const value = amountOf(text);
  return value >= MIN_INSURANCE && value <= MAX_INSURANCE ? value : null;
};

// Lo único que puede haber entre «seguro» y su monto: cobertura, compañía, plazo o «aproximado». Con otra
// palabra en el medio el monto es de otra cosa («seguro y empadronamiento. Entrega $ 100.000»).
const INSURANCE_GAP_WORDS = new Set((
  "contra todo riesgo total global plus full premium completo completa basico basica cobertura " +
  "terceros tercero responsabilidad civil rc triple hurto robo incendio " +
  "anual ano por contado pago valor costo referencia estimado aprox aproximado aproximadamente desde actual modo indicativo consultar debe asegurador " +
  "de del en con el la es su a e y un unos automotor auto seguro seguros tresxdos " +
  "bse banco estado sura porto mapfre sancor hdi sbi surco barbuss berkley san cristobal"
).split(" "));
const INSURANCE_WORD = /\bseguro\b/gi;
const INSURANCE_AFTER = new RegExp(`^([^$\\d]{0,75})(u\\$s ?|us\\$ ?|usd ?|\\$ ?)?${AMOUNT}([^$]{0,28})`, "i");
const NOT_A_YEARLY_PRICE = /mensual|por mes|al mes|\/ ?mes|cuotas? de/i;
const NOT_PESOS = /^\s*(?:km|kil|u\$s|usd|d[oó]lar|cc\b|hp\b)/i;
const plainWords = (text: string): string[] =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().match(/[a-z]+/g) ?? [];

/** El BSE vende tres años al precio de dos: «3x2 $ 105.000» son $ 35.000 por año. */
const THREE_FOR_TWO_MIN = 75_000;

/**
 * «Seguro total en SURA $ 53.000», «Pago de seguro contado anual: $ 44.926», «Seguro: todo riesgo 3x2 $ 105.000».
 * «Seguro $: 19.940» queda afuera a propósito: es la plantilla de una automotora que escribe ahí su patente
 * multiplicada por 1,2 (16.617 y 19.940, 55.411 y 66.493), no lo que cobra una compañía.
 */
function readSingleInsurance(flat: string): DeclaredInsurance | null {
  const found: DeclaredInsurance = { terceros: null, total: null };
  const text = flat.replace(/3 ?(?:x|\*|por) ?2/gi, "tresxdos");
  for (const word of text.matchAll(INSURANCE_WORD)) {
    const match = INSURANCE_AFTER.exec(text.slice(word.index + word[0].length));
    if (!match) continue;
    const [, gap, currency, amount, after] = match as unknown as [string, string, string | undefined, string, string];
    if (currency?.toLowerCase().startsWith("u") || NOT_PESOS.test(after) || NOT_A_YEARLY_PRICE.test(`${gap} ${after}`)) continue;
    const words = plainWords(gap);
    if (!words.every(item => INSURANCE_GAP_WORDS.has(item))) continue;
    // Una frase cerrada y un número sin signo de pesos: «Seguro total. 120.000 km».
    if (!currency && /\w\s*\.\s*$/.test(gap) && !/(?:aprox|anual)\s*\.\s*$/i.test(gap)) continue;
    const threeForTwo = /tresxdos/i.test(`${gap} ${after}`);
    const declared = amountOf(amount);
    if (threeForTwo && declared < THREE_FOR_TWO_MIN && !/anual|por a[nñ]o/i.test(`${gap} ${after}`)) continue;
    const value = insuranceAmount(String(threeForTwo && declared >= THREE_FOR_TWO_MIN ? Math.round(declared / 3) : declared));
    if (value === null) continue;
    const thirdParty = words.some(item => ["terceros", "tercero", "civil", "rc", "triple", "hurto", "robo", "incendio"].includes(item));
    if (thirdParty) found.terceros ??= value;
    else found.total ??= value;
  }
  return found.terceros === null && found.total === null ? null : found;
}

export function readDeclaredInsurance(text: string): DeclaredInsurance | null {
  if (!/seguro/i.test(text)) return null;
  const flat = flatten(text);
  const pair = INSURANCE_PAIR.exec(flat);
  if (pair) {
    const [terceros, total] = [insuranceAmount(pair[1]!), insuranceAmount(pair[2]!)];
    if (terceros !== null && total !== null && total > terceros) return { terceros, total };
  }
  return readSingleInsurance(flat);
}

/** Una fila por aviso en `carcostclaims` (privada): sobrevive al aviso, que se vende y se retira. */
export interface CarCostClaim {
  key: string;
  marketSlug: string;
  year: number;
  electric: boolean;
  /** El combustible para comparar seguros (`insuranceFuelOf`); null si no se sabe. */
  fuel?: CarFuel | null;
  /** Con qué versión se leyó el seguro (`INSURANCE_READER_VERSION`). */
  reader?: number;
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
  insuranceFuel: CarFuel | null = listing.fuel,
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
    fuel: insuranceFuel,
    reader: INSURANCE_READER_VERSION,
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
export const INSURANCE_BAND_EDGES = [9_000, 13_000, 18_000, 25_000, 35_000, null] as const;
const MIN_BAND_ADVERTS = 15;
/** Para comparar un combustible con los de nafta y diésel del mismo precio hacen falta avisos y vendedores distintos. */
export const INSURANCE_FUEL_MIN = { adverts: 15, sellers: 5 } as const;

type InsuranceClaim = CarCostClaim & { insurance: DeclaredInsurance };
type TotalClaim = InsuranceClaim & { insurance: { total: number } };

function bandOf(claims: readonly CarCostClaim[], values: readonly number[], maxUsd: number | null): PublicCarInsuranceBand {
  return {
    maxUsd,
    p25: Math.round(quantile(values, 0.25)),
    median: Math.round(quantile(values, 0.5)),
    p75: Math.round(quantile(values, 0.75)),
    adverts: values.length,
    sellers: sellersOf(claims),
  };
}

function totalBands(claims: readonly TotalClaim[]): PublicCarInsuranceBand[] {
  const bands: PublicCarInsuranceBand[] = [];
  let floor = 0;
  for (const edge of INSURANCE_BAND_EDGES) {
    const group = claims.filter(claim => claim.priceUsd >= floor && (edge === null || claim.priceUsd < edge));
    if (group.length < MIN_BAND_ADVERTS) {
      // La última sin muestra extiende la anterior: mejor una franja ancha que un hueco.
      const previous = bands[bands.length - 1];
      if (edge === null && previous) previous.maxUsd = null;
      continue;
    }
    bands.push(bandOf(group, group.map(claim => claim.insurance.total), edge));
    floor = edge ?? floor;
  }
  return bands;
}

/**
 * Cuánto declaran los híbridos y los eléctricos contra un auto a nafta o diésel del MISMO precio: la mediana
 * de cada aviso sobre la de su franja (1,05 = 5 % más). Es la respuesta uruguaya a «el híbrido paga más».
 * Con menos avisos que `INSURANCE_FUEL_MIN` no hay factor; y si el intervalo de la mediana (90 %) contiene al
 * 1, la diferencia no se distingue de cero y el factor es 1: «lo mismo que un naftero de ese precio».
 */
function fuelFactors(claims: readonly TotalClaim[], bands: readonly PublicCarInsuranceBand[]): PublicCarCostBase["insuranceFuel"] {
  const factors: NonNullable<PublicCarCostBase["insuranceFuel"]> = {};
  for (const fuel of ["hibrido", "electrico"] as const) {
    const group = claims.filter(claim => claim.fuel === fuel);
    const ratios = group.flatMap(claim => {
      const band = bands.find(item => item.maxUsd === null || claim.priceUsd < item.maxUsd);
      return band ? [claim.insurance.total / band.median] : [];
    });
    const sellers = sellersOf(group);
    if (ratios.length < INSURANCE_FUEL_MIN.adverts || sellers < INSURANCE_FUEL_MIN.sellers) continue;
    const sorted = [...ratios].sort((a, b) => a - b);
    const tail = Math.floor((sorted.length - 1.64 * Math.sqrt(sorted.length)) / 2);
    const same = sorted[tail]! <= 1 && sorted[sorted.length - 1 - tail]! >= 1;
    factors[fuel] = { factor: same ? 1 : Math.round(median(ratios) * 100) / 100, adverts: ratios.length, sellers };
  }
  return factors;
}

/** Los rangos de seguro que declaran los avisos. Una franja con menos de 15 avisos se une a la siguiente. */
export function insuranceBands(
  claims: readonly CarCostClaim[],
): Pick<PublicCarCostBase, "insuranceTotal" | "insuranceTerceros" | "insuranceFuel" | "insuranceAdverts"> {
  const figures = ({ seller, year, insurance }: InsuranceClaim): string => [seller, year, insurance.total, insurance.terceros].join("|");
  const usable = claims.filter((claim): claim is InsuranceClaim =>
    !!claim.insurance && claim.reader === INSURANCE_READER_VERSION && claim.priceUsd >= 1_000);
  // Un auto publicado dos veces no es otro dato, ni con el mismo modelo ni como «308» y «308 Hybrid».
  const unique = dedupe(
    dedupe(usable, claim => `${figures(claim)}|${claim.marketSlug}`),
    claim => `${figures(claim)}|${claim.priceUsd}`,
  );
  const totals = unique.filter((claim): claim is TotalClaim => claim.insurance.total !== null);
  // La base es la de combustión: mezclados, los eléctricos bajarían la franja con que se los compara.
  const bands = totalBands(totals.filter(claim => claim.fuel !== "hibrido" && claim.fuel !== "electrico"));
  const terceros = unique.filter(claim => claim.insurance.terceros !== null);
  return {
    insuranceTotal: bands,
    insuranceTerceros: terceros.length >= MIN_BAND_ADVERTS ? bandOf(terceros, terceros.map(claim => claim.insurance.terceros!), null) : null,
    insuranceFuel: fuelFactors(totals, bands),
    insuranceAdverts: unique.length,
  };
}

export function buildCarCostBase(claims: readonly CarCostClaim[], patente: PatenteIndex): PublicCarCostBase {
  return { patenteFactor: patente.factor, patenteAdverts: patente.adverts, patenteSellers: patente.sellers, ...insuranceBands(claims) };
}
