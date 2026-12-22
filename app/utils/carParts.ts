/**
 * Repuestos por modelo y año en /autos-usados-uruguay (classes/autos/repuestosGrade.ts): cuánto cuesta
 * y qué tan fácil es conseguir lo de un choque y de una rotura grande. Acá vive todo lo que el app
 * necesita para filtrar, ordenar y pintar ese dato.
 */
import type {
  PublicCarPartGroup,
  PublicCarPartKey,
  PublicCarPartsCost,
  PublicCarPartsEase,
  PublicCarPartsGrade,
  PublicCarPartsGroupGrade,
  PublicCarPartState,
  PublicCarPartsYear,
  PublicCarPartsYearPart,
} from './carsPublic'
import { CAR_PART_LABELS } from './carAdvisorFigures'

export const CAR_PARTS_EASES: readonly PublicCarPartsEase[] = ['facil', 'regular', 'dificil']
export const CAR_PARTS_COSTS: readonly PublicCarPartsCost[] = ['economico', 'promedio', 'caro']

/** Lo que dicen el filtro y su faceta. */
export const CAR_PARTS_EASE_LABELS: Record<PublicCarPartsEase, string> = {
  facil: 'Fáciles de conseguir',
  regular: 'Regulares',
  dificil: 'Difíciles de conseguir',
}
export const CAR_PARTS_COST_LABELS: Record<PublicCarPartsCost, string> = {
  economico: 'Económicos',
  promedio: 'Precio promedio',
  caro: 'Caros',
}
/** Después de «Repuestos …» en el chip de filtro activo. */
export const CAR_PARTS_COST_CHIP: Record<PublicCarPartsCost, string> = {
  economico: 'económicos',
  promedio: 'de precio promedio',
  caro: 'caros',
}

const EASE_SHORT: Record<PublicCarPartsEase, string> = {
  facil: 'fáciles',
  regular: 'regulares',
  dificil: 'difíciles',
}
const COST_SHORT: Record<PublicCarPartsCost, string> = {
  economico: 'económicos',
  promedio: 'precio promedio',
  caro: 'caros',
}

/** Lo que va después de «Repuestos» en la tarjeta: «fáciles · económicos»; con un solo eje, sólo ése. */
export function carPartsCardValue(grade: PublicCarPartsGrade | null | undefined): string | null {
  if (!grade || (!grade.ease && !grade.cost)) return null
  if (grade.ease && grade.cost) return `${EASE_SHORT[grade.ease]} · ${COST_SHORT[grade.cost]}`
  if (grade.ease) return CAR_PARTS_EASE_LABELS[grade.ease].toLowerCase()
  return COST_SHORT[grade.cost!]
}

/** La misma línea con su sujeto: «Repuestos fáciles · económicos». */
export function carPartsCardText(grade: PublicCarPartsGrade | null | undefined): string | null {
  const value = carPartsCardValue(grade)
  return value ? `Repuestos ${value}` : null
}

/**
 * El índice de costo dicho en palabras, tras «Sus repuestos …»: lo usan la ficha (OwnershipInsight)
 * y el bloque de repuestos, para que digan la misma cifra igual. Menos de 5 % es ruido.
 */
export function carPartsIndexPhrase(index: number): string {
  const diff = Math.round(Math.abs(index - 1) * 100)
  return diff < 5
    ? 'cuestan más o menos lo mismo que los de un auto promedio'
    : `salen ${diff} % ${index < 1 ? 'menos' : 'más'} que los de un auto promedio`
}

const STATE_TEXT: Record<PublicCarPartState, string> = {
  disponible: 'sí',
  escasa: 'pocas ofertas',
  sin_oferta: 'no se encontró',
  sin_dato: 'sin medir',
}
export const carPartsStateText = (state: PublicCarPartState): string => STATE_TEXT[state]

export const CAR_PARTS_GROUP_LABELS: Record<PublicCarPartGroup, string> = {
  choque: 'Choque',
  mecanica: 'Mecánica',
  mantenimiento: 'Mantenimiento',
}
export const CAR_PARTS_GROUPS: readonly PublicCarPartGroup[] = [
  'choque',
  'mecanica',
  'mantenimiento',
]
const STATES: readonly PublicCarPartState[] = ['disponible', 'escasa', 'sin_oferta', 'sin_dato']

const num = (value: unknown): number | null => {
  const n = Number(value)
  return value === null || value === undefined || !Number.isFinite(n) ? null : n
}

function groupOf(value: unknown): PublicCarPartsGroupGrade {
  const row = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>
  return {
    ease: CAR_PARTS_EASES.find(item => item === row.ease) ?? null,
    easeScore: num(row.easeScore),
    cost: CAR_PARTS_COSTS.find(item => item === row.cost) ?? null,
    costIndex: num(row.costIndex),
  }
}

function partOf(value: unknown): PublicCarPartsYearPart | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const key = row.key as PublicCarPartKey
  const state = STATES.find(item => item === row.state)
  if (!(key in CAR_PART_LABELS) || !state) return null
  return {
    key,
    state,
    offers: num(row.offers) ?? 0,
    sellers: num(row.sellers) ?? 0,
    median: num(row.median),
    p25: num(row.p25),
    p75: num(row.p75),
  }
}

/** El documento de `carpartsreports` reducido a un año, campo por campo: lo que sale por la API. */
export function publicPartsYear(
  doc: unknown,
  year: number
): { marketSlug: string; model: string; readAt: string; year: PublicCarPartsYear } | null {
  if (!doc || typeof doc !== 'object') return null
  const row = doc as Record<string, unknown>
  if (!Array.isArray(row.years)) return null
  const found = (row.years as Array<Record<string, unknown>>).find(
    entry => entry && Number(entry.year) === year
  )
  if (!found) return null
  const groups = (found.groups ?? {}) as Record<string, unknown>
  const grade = carPartsRow(found.grade) ?? {
    ease: null,
    cost: null,
    easeRank: null,
    costIndex: null,
    hitUyu: null,
    readAt: '',
  }
  return {
    marketSlug: String(row.marketSlug ?? ''),
    model: String(row.model ?? ''),
    readAt: String(row.readAt ?? ''),
    year: {
      year,
      groups: {
        choque: groupOf(groups.choque),
        mecanica: groupOf(groups.mecanica),
        mantenimiento: groupOf(groups.mantenimiento),
      },
      parts: (Array.isArray(found.parts) ? found.parts : [])
        .map(partOf)
        .filter((part): part is PublicCarPartsYearPart => !!part),
      grade,
    },
  }
}

const finiteOrNull = (value: unknown, ok: (n: number) => boolean): number | null | undefined => {
  if (value === null || value === undefined) return null
  const n = Number(value)
  return Number.isFinite(n) && ok(n) ? n : undefined
}

/** Lo que guardó el job, revalidado: sólo se publica lo que el job pudo haber escrito. */
export function carPartsRow(value: unknown): PublicCarPartsGrade | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Record<string, unknown>
  const ease =
    row.ease === null || row.ease === undefined
      ? null
      : CAR_PARTS_EASES.find(item => item === row.ease)
  const cost =
    row.cost === null || row.cost === undefined
      ? null
      : CAR_PARTS_COSTS.find(item => item === row.cost)
  const easeRank = finiteOrNull(row.easeRank, n => n >= 0 && n <= 1)
  const costIndex = finiteOrNull(row.costIndex, n => n > 0)
  const hitUyu = finiteOrNull(row.hitUyu, n => n > 0)
  if (
    ease === undefined ||
    cost === undefined ||
    easeRank === undefined ||
    costIndex === undefined ||
    hitUyu === undefined
  )
    return null
  if (ease === null && cost === null) return null
  return {
    ease,
    cost,
    easeRank,
    costIndex,
    hitUyu,
    readAt: typeof row.readAt === 'string' ? row.readAt : '',
  }
}

/** Lo que devuelve GET /api/cars/repuestos/<marketSlug>?year=Y. */
/**
 * La misma pieza en el directorio de repuestos usados (/repuestos-de-autos-uruguay). Sólo las de un
 * choque y las de una rotura grande: pastillas, embrague, correa, filtro, amortiguador y bomba de agua se
 * gastan, y el propio directorio recomienda comprarlas nuevas.
 */
export const CAR_PARTS_USED_SEARCH: Partial<
  Record<PublicCarPartKey, { pieza: string; posicion?: 'delantero' | 'trasero' }>
> = {
  optica: { pieza: 'faro-delantero' },
  paragolpe_delantero: { pieza: 'paragolpes', posicion: 'delantero' },
  paragolpe_trasero: { pieza: 'paragolpes', posicion: 'trasero' },
  capot: { pieza: 'capot' },
  guardabarros: { pieza: 'guardabarros', posicion: 'delantero' },
  espejo: { pieza: 'espejo' },
  tapa_cilindro: { pieza: 'tapa-cilindros' },
  radiador: { pieza: 'radiador' },
  alternador: { pieza: 'alternador' },
  arranque: { pieza: 'motor-de-arranque' },
}

/** Cuántas usadas de una pieza se venden hoy y la más barata: un aviso alcanza, no es un precio típico. */
export interface CarPartUsedOffer {
  key: PublicCarPartKey
  count: number
  fromUyu: number
}

export function carPartsUsedOffers(
  rows: ReadonlyArray<{ piece: string | null; position: string | null; priceUyu: number | null }>
): CarPartUsedOffer[] {
  return Object.entries(CAR_PARTS_USED_SEARCH).flatMap(([key, search]) => {
    const prices = rows.flatMap(row =>
      row.piece === search.pieza &&
      (!search.posicion || row.position === search.posicion) &&
      row.priceUyu
        ? [row.priceUyu]
        : []
    )
    return prices.length
      ? [{ key: key as PublicCarPartKey, count: prices.length, fromUyu: Math.min(...prices) }]
      : []
  })
}

export type CarPartsYearResponse = NonNullable<ReturnType<typeof publicPartsYear>> & {
  /** Vacío si no hay o si no se pudo leer: el bloque se lee igual con los precios de las nuevas. */
  used: CarPartUsedOffer[]
}

/** Lo que el comparador de modelos necesita de cada año (components en /comparar-autos-usados-uruguay). */
export interface CarComparePartsGroup {
  ease: PublicCarPartsEase | null
  easeScore: number | null
  costIndex: number | null
}
export interface CarComparePartsYear {
  year: number
  choque: CarComparePartsGroup
  mecanica: CarComparePartsGroup
  hitUyu: number | null
}

/** El documento de `carpartsreports` reducido a lo que compara la tabla de modelos, año por año. */
export function carComparePartsYears(doc: unknown): CarComparePartsYear[] {
  const years = (doc as { years?: unknown } | null)?.years
  if (!Array.isArray(years)) return []
  return years.flatMap(entry => {
    const found = publicPartsYear(doc, Number((entry as { year?: unknown })?.year))
    if (!found) return []
    const pick = ({ ease, easeScore, costIndex }: PublicCarPartsGroupGrade) => ({
      ease,
      easeScore,
      costIndex,
    })
    return [
      {
        year: found.year.year,
        choque: pick(found.year.groups.choque),
        mecanica: pick(found.year.groups.mecanica),
        hitUyu: found.year.grade.hitUyu,
      },
    ]
  })
}
