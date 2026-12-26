/**
 * La calificación de repuestos por modelo y año (/autos-usados-uruguay): ¿se consiguen las piezas de un
 * choque y de una rotura grande, y cuánto cuestan comparadas con las de los demás autos?
 *
 * Módulo puro: recibe los relevamientos v2 de `currency-autos-parts` (./repuestosHarvest.ts), los años
 * que tienen avisos y el índice viejo del asesor (el de mantenimiento, que no cambia), y devuelve un
 * informe por modelo. Las reglas, medidas y por qué: docs/app/AUTOS.md, "Repuestos por modelo y año".
 *
 * Dos principios que vienen del diseño:
 * - Una página cortada (Mercado Libre dice que hay más de lo que trajo) sin ofertas para el año NO es
 *   "no hay": es "no sé". Sólo una búsqueda completa sin nada para ese año cuenta como `sin_oferta`.
 * - El golpe típico (paragolpe + óptica + capot) es una suma de tres medianas o nada: una suma parcial
 *   parecería barata justo por faltarle la pieza que no se consigue.
 */
import { CAR_PART_GROUPS, PART_MIN_OFFERS, PART_MIN_SELLERS, type CarPartOffer, type CarPartsRecord } from "./repuestos";
import { rangeCovers } from "./repuestosYears";
import { quantile } from "./stats";
import type {
  PublicCarPartGroup, PublicCarPartKey, PublicCarPartsCost, PublicCarPartsEase, PublicCarPartsGrade,
  PublicCarPartsGroupGrade, PublicCarPartsReport, PublicCarPartsYear, PublicCarPartsYearPart,
} from "./publicTypes";

export const PARTS_GRADE_POLICY = {
  /** easeScore desde el que un grupo es "fácil". */
  easyMin: 0.85,
  /** easeScore debajo del cual es "difícil". */
  hardBelow: 0.5,
  /** Con tantas piezas sin oferta (búsqueda completa) el grupo es "difícil" aunque el score alcance. */
  hardNoOffer: 2,
  /** Piezas con dato mínimas para calificar cada grupo (choque tiene 6, mecánica 5). */
  minWithDataChoque: 4,
  minWithDataMecanica: 3,
  /** Piezas con precio mínimas para el índice de costo de un grupo. */
  minPricedForIndex: 3,
  /** Modelo-año con la pieza disponible necesarios para que la pieza tenga base de precio. */
  minBaseline: 5,
  /**
   * Índice de costo: debajo, "económico"; desde, "caro". Los terciles del índice total medidos el
   * 21/12/2026 sobre 18 modelos (306 modelo-año): 0,87 y 1,08. Recalibrar con `npm run parts_grade_report`.
   */
  cheapBelow: 0.87,
  pricyFrom: 1.08,
  /** El golpe típico de frente. */
  hitParts: ["paragolpe_delantero", "optica", "capot"] as readonly PublicCarPartKey[],
};
export type PartsGradePolicy = typeof PARTS_GRADE_POLICY;

/** Lo que un auto eléctrico no tiene: ni se lista ni califica (el Dolphin saldría "difícil" en mecánica). */
const NOT_IN_AN_ELECTRIC = new Set<PublicCarPartKey>([
  "tapa_cilindro", "radiador", "alternador", "arranque", "bomba_agua", "filtro_aceite", "embrague", "distribucion",
]);

/** Los modelos cuyos avisos con combustible conocido son eléctricos en su mayoría (los híbridos no). */
export function electricModels(listings: ReadonlyArray<{ marketSlug?: string | null; fuel?: string | null }>): Set<string> {
  const counts = new Map<string, { electric: number; known: number }>();
  for (const listing of listings) {
    if (!listing.marketSlug || !listing.fuel) continue;
    const entry = counts.get(listing.marketSlug) ?? { electric: 0, known: 0 };
    entry.known += 1;
    if (listing.fuel === "electrico") entry.electric += 1;
    counts.set(listing.marketSlug, entry);
  }
  return new Set([...counts].filter(([, entry]) => entry.electric * 2 > entry.known).map(([slug]) => slug));
}

/** Las ofertas que cuentan para un año: las de rango que lo cubre; si son pocas, más las sin años. */
export function offersForYear(offers: readonly CarPartOffer[], year: number): CarPartOffer[] {
  const dated = offers.filter(offer => offer.years && rangeCovers({ from: offer.from, to: offer.to }, year) === true);
  if (dated.length >= PART_MIN_OFFERS) return dated;
  return [...dated, ...offers.filter(offer => !offer.years)];
}

function yearPart(record: CarPartsRecord, key: PublicCarPartKey, year: number): PublicCarPartsYearPart {
  const read = record.reads?.find(entry => entry.key === key);
  if (!read) return { key, state: "sin_dato", offers: 0, sellers: 0, median: null, p25: null, p75: null };
  const counted = offersForYear(read.offers, year);
  const sellers = new Set(counted.map(offer => offer.seller)).size;
  if (counted.length === 0) {
    // "No se encontró" pide que Mercado Libre haya contestado con su total, y además una de dos: la
    // búsqueda entera leída, o una página por relevancia sin UNA sola oferta del modelo para ningún año
    // (BYD Dolphin, 21/12/2026: 108 resultados y ninguno era un paragolpe del Dolphin). Si hay ofertas
    // de otros años en una página cortada, la del año puede estar más abajo: sin dato.
    const complete = read.total !== null && read.total <= read.read;
    const noneForModel = read.total !== null && read.read > 0 && read.offers.length === 0;
    return { key, state: complete || noneForModel ? "sin_oferta" : "sin_dato", offers: 0, sellers: 0, median: null, p25: null, p75: null };
  }
  if (counted.length < PART_MIN_OFFERS || sellers < PART_MIN_SELLERS) {
    return { key, state: "escasa", offers: counted.length, sellers, median: null, p25: null, p75: null };
  }
  const prices = counted.map(offer => offer.uyu);
  return {
    key, state: "disponible", offers: counted.length, sellers,
    median: Math.round(quantile(prices, 0.5)), p25: Math.round(quantile(prices, 0.25)), p75: Math.round(quantile(prices, 0.75)),
  };
}

const round2 = (value: number): number => Math.round(value * 100) / 100;

function geometricMean(values: readonly number[]): number {
  return Math.exp(values.reduce((sum, value) => sum + Math.log(value), 0) / values.length);
}

function easeLabel(score: number | null, noOffer: number, policy: PartsGradePolicy): PublicCarPartsEase | null {
  if (score === null) return null;
  if (score < policy.hardBelow || noOffer >= policy.hardNoOffer) return "dificil";
  return score >= policy.easyMin ? "facil" : "regular";
}

function costLabel(index: number | null, policy: PartsGradePolicy): PublicCarPartsCost | null {
  if (index === null) return null;
  if (index < policy.cheapBelow) return "economico";
  return index >= policy.pricyFrom ? "caro" : "promedio";
}

interface Scored { grade: PublicCarPartsGroupGrade }

/** Un grupo difícil por piezas sin oferta ordena como difícil: su puntaje queda debajo del corte. */
const HARD_CAP_GAP = 0.01;

function scoreGroup(
  parts: readonly PublicCarPartsYearPart[], minWithData: number, baseline: ReadonlyMap<PublicCarPartKey, number>, policy: PartsGradePolicy,
): Scored {
  const withData = parts.filter(part => part.state !== "sin_dato");
  const noOffer = parts.filter(part => part.state === "sin_oferta").length;
  const rawScore = withData.length >= minWithData
    ? round2(withData.reduce((sum, part) => sum + (part.state === "disponible" ? 1 : part.state === "escasa" ? 0.5 : 0), 0) / withData.length)
    : null;
  const easeScore = rawScore !== null && noOffer >= policy.hardNoOffer ? Math.min(rawScore, round2(policy.hardBelow - HARD_CAP_GAP)) : rawScore;
  const ratios = parts.flatMap(part => {
    const base = baseline.get(part.key);
    return part.median !== null && base ? [part.median / base] : [];
  });
  const costIndex = ratios.length >= policy.minPricedForIndex ? round2(geometricMean(ratios)) : null;
  return { grade: { ease: easeLabel(easeScore, noOffer, policy), easeScore, cost: costLabel(costIndex, policy), costIndex } };
}

/**
 * `newYears`: los años que sólo tienen avisos 0 km. Se califican con la misma vara, pero no la mueven: la base
 * de precio de cada pieza es la de los usados, y sumarle los 2026 y 2027 cambiaría la nota de autos que no
 * cambiaron.
 */
export function gradeModelYears(
  records: readonly CarPartsRecord[],
  years: ReadonlyMap<string, readonly number[]>,
  legacyIndex: ReadonlyMap<string, number | null>,
  policy: PartsGradePolicy = PARTS_GRADE_POLICY,
  electric: ReadonlySet<string> = new Set(),
  newYears: ReadonlyMap<string, readonly number[]> = new Map(),
): Map<string, PublicCarPartsReport> {
  const keys = (group: PublicCarPartGroup): readonly PublicCarPartKey[] => CAR_PART_GROUPS[group];
  const allKeys = [...keys("choque"), ...keys("mecanica"), ...keys("mantenimiento")];
  const current = records.filter(record => record.version === 2);

  // Primera pasada: las piezas de cada modelo-año. La base de precio necesita verlas todas antes.
  const perModel = current.map(record => {
    const usedYears = new Set(years.get(record.marketSlug) ?? []);
    return { record, usedYears, allYears: [...new Set([...usedYears, ...(newYears.get(record.marketSlug) ?? [])])].sort((a, b) => a - b) };
  }).map(({ record, usedYears, allYears }) => ({
    record,
    years: allYears.map(year => ({
      year,
      baseline: usedYears.has(year),
      parts: allKeys
        .filter(key => !(electric.has(record.marketSlug) && NOT_IN_AN_ELECTRIC.has(key)))
        .map(key => yearPart(record, key, year)),
    })),
  }));

  // Base por pieza: mediana de las medianas de los modelo-año con la pieza disponible (cada uno pesa uno).
  const medians = new Map<PublicCarPartKey, number[]>();
  for (const model of perModel) {
    for (const entry of model.years) {
      if (!entry.baseline) continue;
      for (const part of entry.parts) {
        if (part.median === null) continue;
        const list = medians.get(part.key);
        if (list) list.push(part.median);
        else medians.set(part.key, [part.median]);
      }
    }
  }
  const baseline = new Map<PublicCarPartKey, number>();
  for (const [key, list] of medians) if (list.length >= policy.minBaseline) baseline.set(key, quantile(list, 0.5));

  const out = new Map<string, PublicCarPartsReport>();
  for (const { record, years: entries } of perModel) {
    const legacy = legacyIndex.get(record.marketSlug) ?? null;
    const reportYears: PublicCarPartsYear[] = entries.map(({ year, parts }) => {
      const pick = (group: PublicCarPartGroup) => parts.filter(part => keys(group).includes(part.key));
      const choque = scoreGroup(pick("choque"), policy.minWithDataChoque, baseline, policy);
      const isElectric = electric.has(record.marketSlug);
      const mecanica: Scored = isElectric
        ? { grade: { ease: null, easeScore: null, cost: null, costIndex: null } }
        : scoreGroup(pick("mecanica"), policy.minWithDataMecanica, baseline, policy);
      const mantenimiento: PublicCarPartsGroupGrade = { ease: null, easeScore: null, cost: costLabel(legacy, policy), costIndex: legacy };

      // En un eléctrico el total es el choque: la mecánica no aplica.
      const scores = isElectric ? [choque.grade.easeScore] : [choque.grade.easeScore, mecanica.grade.easeScore];
      const easeRank = scores.every(score => score !== null) ? Math.min(...(scores as number[])) : null;
      const groupIndexes = [choque.grade.costIndex, mecanica.grade.costIndex, legacy].filter((value): value is number => value !== null && value > 0);
      const costIndex = groupIndexes.length >= 2 ? round2(geometricMean(groupIndexes)) : null;
      const hit = policy.hitParts.map(key => parts.find(part => part.key === key)?.median ?? null);
      const hitUyu = hit.every(value => value !== null) ? Math.round((hit as number[]).reduce((sum, value) => sum + value, 0) / 100) * 100 : null;

      const grade: PublicCarPartsGrade = {
        // El peor de los dos grupos: los puntajes ya vienen topados, así etiqueta y orden coinciden.
        ease: easeLabel(easeRank, 0, policy),
        cost: costLabel(costIndex, policy),
        easeRank, costIndex, hitUyu, readAt: record.readAt,
      };
      return { year, groups: { choque: choque.grade, mecanica: mecanica.grade, mantenimiento }, parts, grade };
    });
    out.set(record.marketSlug, { marketSlug: record.marketSlug, brand: record.brand, model: record.model, readAt: record.readAt, years: reportYears });
  }
  return out;
}
