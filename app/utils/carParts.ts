/**
 * Repuestos por modelo y año en /autos-usados-uruguay (classes/autos/repuestosGrade.ts): cuánto cuesta
 * y qué tan fácil es conseguir lo de un choque y de una rotura grande. Acá vive todo lo que el app
 * necesita para filtrar, ordenar y pintar ese dato.
 */
import type { PublicCarPartsCost, PublicCarPartsEase, PublicCarPartsGrade } from './carsPublic'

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

/** La línea de la tarjeta: «Repuestos fáciles · económicos»; con un solo eje, sólo ése. */
export function carPartsCardText(grade: PublicCarPartsGrade | null | undefined): string | null {
  if (!grade || (!grade.ease && !grade.cost)) return null
  if (grade.ease && grade.cost)
    return `Repuestos ${EASE_SHORT[grade.ease]} · ${COST_SHORT[grade.cost]}`
  if (grade.ease) return `Repuestos ${CAR_PARTS_EASE_LABELS[grade.ease].toLowerCase()}`
  return `Repuestos ${COST_SHORT[grade.cost!]}`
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
